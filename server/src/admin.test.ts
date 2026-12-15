import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Presence } from '@veroplay/shared';
import { adminRouter, onlineRouter, type OnlineSource, type OnlineUser } from './admin';

interface Body {
  counts: typeof COUNTS;
  users: OnlineUser[];
}

const TOKEN = 'a-long-enough-admin-token-for-tests';

const players: { id: string; status: Presence }[] = [
  { id: 'anna', status: 'playing' },
  { id: 'guest1', status: 'playing' },
  { id: 'bruno', status: 'playingLocal' },
  { id: 'guest2', status: 'online' },
];
let usernamesFail = false;
const source: OnlineSource = {
  players: () => players,
  room: (id) => (id === 'anna' || id === 'guest1' ? { gameId: 'scopa', name: id === 'anna' ? 'Anna' : 'Ospite' } : null),
  usernames: async (ids) => {
    if (usernamesFail) throw new Error('database down');
    const accounts = new Map([['anna', 'Anna'], ['bruno', 'Bruno']]);
    return new Map(ids.flatMap((id) => (accounts.has(id) ? [[id, accounts.get(id)!] as const] : [])));
  },
};

const COUNTS = {
  online: { total: 4, accounts: 2, guests: 2 },
  inGame: { total: 3, accounts: 2, guests: 1 },
  playing: 2,
  playingLocal: 1,
};

const servers: ReturnType<express.Express['listen']>[] = [];
async function start(token: string | undefined) {
  const app = express();
  app.use('/api/online', onlineRouter(source, 0));
  app.use('/api/admin', adminRouter(token, source));
  const server = app.listen(0);
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address() as AddressInfo;
  return (path: string, auth?: string) =>
    fetch(`http://127.0.0.1:${port}${path.startsWith('/api/') ? '' : '/api/admin'}${path}`, { headers: auth ? { Authorization: auth } : {} });
}

let get: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
  get = await start(TOKEN);
});
afterAll(() => servers.forEach((s) => s.close()));

describe('public counts', () => {
  it('answers with the counts only, without a token', async () => {
    const res = await get('/api/online');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ ok: true, counts: COUNTS });
  });

  it('keeps the totals when the database is down', async () => {
    usernamesFail = true;
    const body = (await (await get('/api/online')).json()) as { counts: typeof COUNTS };
    usernamesFail = false;
    expect(body.counts.online).toEqual({ total: 4, accounts: null, guests: null });
    expect(body.counts.inGame.total).toBe(3);
  });

  it('reuses the counts for a while', async () => {
    let calls = 0;
    const app = express();
    app.use('/c', onlineRouter({ players: () => players, usernames: async () => (calls++, new Map()) }, 60_000));
    const server = app.listen(0);
    servers.push(server);
    await new Promise((resolve) => server.once('listening', resolve));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/c`;
    await fetch(url);
    await fetch(url);
    expect(calls).toBe(1);
  });
});

describe('admin API', () => {
  it('lists the players online with the counts', async () => {
    const res = await get('/online', `Bearer ${TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = (await res.json()) as Body;
    expect(body.counts).toEqual(COUNTS);
    expect(body.users).toEqual([
      { id: 'anna', name: 'Anna', account: true, status: 'playing', gameId: 'scopa' },
      { id: 'guest1', name: 'Ospite', account: false, status: 'playing', gameId: 'scopa' },
      { id: 'bruno', name: 'Bruno', account: true, status: 'playingLocal', gameId: null },
      { id: 'guest2', name: null, account: false, status: 'online', gameId: null },
    ]);
  });

  it('filters by being in a game, keeping the counts of everyone', async () => {
    const playing = (await (await get('/online?inGame=true', `Bearer ${TOKEN}`)).json()) as Body;
    expect(playing.users.map((u) => u.id)).toEqual(['anna', 'guest1', 'bruno']);
    expect(playing.counts).toEqual(COUNTS);
    const idle = (await (await get('/online?inGame=false', `Bearer ${TOKEN}`)).json()) as Body;
    expect(idle.users.map((u) => u.id)).toEqual(['guest2']);
    expect((await get('/online?inGame=maybe', `Bearer ${TOKEN}`)).status).toBe(400);
  });

  it('still answers when the database is down', async () => {
    usernamesFail = true;
    const body = (await (await get('/online?inGame=true', `Bearer ${TOKEN}`)).json()) as Body;
    usernamesFail = false;
    expect(body.counts.inGame).toEqual({ total: 3, accounts: null, guests: null });
    expect(body.users[0]).toEqual({ id: 'anna', name: 'Anna', account: null, status: 'playing', gameId: 'scopa' });
  });

  it('refuses missing or wrong tokens', async () => {
    expect((await get('/online')).status).toBe(401);
    expect((await get('/online', `Bearer ${TOKEN}x`)).status).toBe(401);
    expect((await get('/online', TOKEN)).status).toBe(401);
  });

  it('locks an address after too many wrong tokens', async () => {
    const own = await start(TOKEN);
    for (let i = 0; i < 20; i++) await own('/online', 'Bearer wrong');
    expect((await own('/online', 'Bearer wrong')).status).toBe(429);
    expect((await own('/online', `Bearer ${TOKEN}`)).status).toBe(429);
  });

  it('is off without a token, or with a short one', async () => {
    expect((await (await start(undefined))('/online', 'Bearer x')).status).toBe(404);
    expect((await (await start('short'))('/online', 'Bearer short')).status).toBe(404);
  });
});
