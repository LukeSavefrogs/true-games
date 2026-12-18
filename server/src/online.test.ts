import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, describe, expect, it } from 'vitest';
import type { Presence } from '@veroplay/shared';
import { onlineRouter, type OnlineSource } from './online';

const players: { id: string; status: Presence }[] = [
  { id: 'anna', status: 'playing' },
  { id: 'guest1', status: 'playing' },
  { id: 'bruno', status: 'playingLocal' },
  { id: 'guest2', status: 'online' },
];
let usernamesFail = false;
let lookups = 0;
const source: OnlineSource = {
  players: () => players,
  usernames: async (ids) => {
    lookups++;
    if (usernamesFail) throw new Error('database down');
    const accounts = new Map([
      ['anna', 'Anna'],
      ['bruno', 'Bruno'],
    ]);
    return new Map(ids.flatMap((id) => (accounts.has(id) ? [[id, accounts.get(id)!] as const] : [])));
  },
};

const servers: ReturnType<express.Express['listen']>[] = [];
async function start(ttlMs: number) {
  const app = express();
  app.use('/api/online', onlineRouter(source, ttlMs));
  const server = app.listen(0);
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/online`;
  return () => fetch(url);
}
afterAll(() => servers.forEach((s) => s.close()));

describe('online counts', () => {
  it('answers with the counts only, split by accounts and guests', async () => {
    const res = await (await start(0))();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({
      ok: true,
      counts: {
        online: { total: 4, accounts: 2, guests: 2 },
        inGame: { total: 3, accounts: 2, guests: 1 },
        playing: 2,
        playingLocal: 1,
      },
    });
  });

  it('keeps the totals when the database is down', async () => {
    usernamesFail = true;
    const body = (await (await (await start(0))()).json()) as {
      counts: { online: unknown; inGame: { total: number } };
    };
    usernamesFail = false;
    expect(body.counts.online).toEqual({ total: 4, accounts: null, guests: null });
    expect(body.counts.inGame.total).toBe(3);
  });

  it('reuses the counts for a while', async () => {
    const get = await start(60_000);
    const before = lookups;
    await get();
    await get();
    expect(lookups - before).toBe(1);
  });
});
