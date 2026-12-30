import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// The browsers' push services, faked: 'gone' answers like an expired subscription.
const sent: { endpoint: string; payload: string }[] = [];
vi.mock('web-push', async (original) => {
  const real = await original<typeof import('web-push')>();
  return {
    ...real,
    sendNotification: vi.fn(async (sub: { endpoint: string }, payload: string) => {
      if (sub.endpoint.endsWith('gone')) throw new real.WebPushError('Gone', 410, {}, '', sub.endpoint);
      sent.push({ endpoint: sub.endpoint, payload });
      return { statusCode: 201, body: '', headers: {} };
    }),
  };
});

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-push-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
// Like docker-compose: an http site must not stop the server (push subjects are https: or mailto:).
process.env.MAIL_APP_URL = 'http://localhost:5173';
const db = await import('./db');
const { announceNewGames, notify, pushEndpoint, pushMessage } = await import('./push');

/** The message in a notification, as the service worker reads it. */
const message = (payload: string): Awaited<ReturnType<typeof pushMessage>> => JSON.parse(payload);

const keys = { p256dh: 'key', auth: 'secret' };

beforeAll(async () => {
  await db.initDb();
  await db.createAccount(
    { id: 'anna', username: 'Anna', email: 'anna@example.com', passwordHash: 'x', lang: 'en' },
    'session-anna',
  );
  await db.createAccount(
    { id: 'bruno', username: 'Bruno', email: 'bruno@example.com', passwordHash: 'x', lang: null },
    'session-bruno',
  );
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('push notifications', () => {
  it('writes the texts in the player language', async () => {
    const invite = {
      kind: 'invite',
      name: 'Bruno',
      gameId: 'tictactoe',
      code: 'ABCD',
      marathon: false,
      team: false,
    } as const;
    expect(await pushMessage(invite, 'en')).toEqual({
      title: 'Invitation to play',
      body: 'Bruno invites you to play Tic-Tac-Toe',
      url: '/room/ABCD',
      tag: 'invite-ABCD',
      renotify: true,
    });
    expect((await pushMessage(invite, null)).body).toBe('Bruno ti invita a giocare a Tris');
    expect((await pushMessage({ kind: 'friend-request', name: 'Anna' }, 'es')).body).toBe(
      'Anna quiere añadirte a sus amigos',
    );
  });

  it('names the new games, in the player language', async () => {
    expect(await pushMessage({ kind: 'new-game', games: ['blocks'] }, 'en')).toEqual({
      title: 'New game on TRUESAVE',
      body: 'You can now play “Block Rain”',
      url: '/game/blocks',
      tag: 'new-game',
    });
    expect(await pushMessage({ kind: 'new-game', games: ['fifteen', 'blocks'] }, 'es')).toMatchObject({
      body: 'Ahora puedes jugar a “Rompecabezas del 15” y “Lluvia de bloques”',
      url: '/games',
    });
  });

  it('reaches every device of the account and drops the expired ones', async () => {
    await db.addPushSubscription('anna', 'session-anna', {
      endpoint: 'https://fcm.googleapis.com/fcm/send/phone',
      ...keys,
    });
    await db.addPushSubscription('anna', 'session-anna', {
      endpoint: 'https://fcm.googleapis.com/fcm/send/gone',
      ...keys,
    });
    expect(await notify('anna', { kind: 'friend-accepted', name: 'Bruno' })).toBe(1);
    expect(sent.map((s) => s.endpoint)).toEqual(['https://fcm.googleapis.com/fcm/send/phone']);
    expect(message(sent[0].payload).body).toBe('Bruno accepted your friend request');
    expect((await db.pushTargets('anna', 'invite')).targets.map((t) => t.endpoint)).toEqual([
      'https://fcm.googleapis.com/fcm/send/phone',
    ]);
    expect(await notify('bruno', { kind: 'friend-request', name: 'Anna' })).toBe(0);
  });

  it('moves a device to the account that subscribed last, and stops at logout', async () => {
    await db.addPushSubscription('bruno', 'session-bruno', {
      endpoint: 'https://fcm.googleapis.com/fcm/send/phone',
      ...keys,
    });
    expect(await db.hasPushSubscription('anna', 'https://fcm.googleapis.com/fcm/send/phone')).toBe(false);
    expect(await db.hasPushSubscription('bruno', 'https://fcm.googleapis.com/fcm/send/phone')).toBe(true);
    // Only the owner can turn it off.
    expect(await db.removePushSubscription('anna', 'https://fcm.googleapis.com/fcm/send/phone')).toBe(false);
    await db.deleteSession('session-bruno');
    expect((await db.pushTargets('bruno', 'invite')).targets).toEqual([]);
  });

  it('sends only to the browsers push services', () => {
    expect(pushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).not.toBeNull();
    expect(pushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).not.toBeNull();
    expect(pushEndpoint('https://web.push.apple.com/abc')).not.toBeNull();
    expect(pushEndpoint('https://wns2-db5p.notify.windows.com/w/?token=abc')).not.toBeNull();
    expect(pushEndpoint('https://example.com/push')).toBeNull();
    expect(pushEndpoint('https://fcm.googleapis.com.evil.com/x')).toBeNull();
    expect(pushEndpoint('https://fcm.googleapis.com:8443/x')).toBeNull();
    expect(pushEndpoint('http://fcm.googleapis.com/x')).toBeNull();
  });

  it('skips the kinds the player turned off', async () => {
    await db.addPushSubscription('anna', 'session-anna', {
      endpoint: 'https://fcm.googleapis.com/fcm/send/tablet',
      ...keys,
    });
    expect(await db.setPushKind('anna', 'invite', false)).toEqual(['invite']);
    expect(await db.setPushKind('anna', 'friend-accepted', false)).toEqual(['invite', 'friend-accepted']);
    expect(await db.setPushKind('anna', 'friend-accepted', true)).toEqual(['invite']);
    expect(await db.pushKindsOff('anna')).toEqual(['invite']);
    expect((await db.pushTargets('anna', 'invite')).targets).toEqual([]);
    expect((await db.pushTargets('anna', 'friend-request')).targets).toHaveLength(1);
    expect(await db.notifiable(['anna'], 'invite')).toEqual(new Set());
    expect(await db.notifiable(['anna'], 'friend-request')).toEqual(new Set(['anna']));
    await db.setPushKind('anna', 'invite', true);
    expect(await db.notifiable(['anna'], 'invite')).toEqual(new Set(['anna']));
  });

  it('keeps at most MAX_PUSH_DEVICES devices per account', async () => {
    for (let i = 0; i < db.MAX_PUSH_DEVICES + 3; i++) {
      await db.addPushSubscription('bruno', 'session-bruno-2', {
        endpoint: `https://fcm.googleapis.com/fcm/send/b${i}`,
        ...keys,
      });
    }
    expect((await db.pushTargets('bruno', 'invite')).targets).toHaveLength(db.MAX_PUSH_DEVICES);
  });

  it('sends again the games a stopped server did not finish', async () => {
    const start = Date.now() - 3 * db.ANNOUNCE_STALE_MS;
    // A server claims them and stops before sending.
    const first = await db.claimNewGames(start);
    expect(first.games).toContain('blocks');
    expect(first.retryIn).toBeNull();
    // Another server, a minute later: still being sent, look again later.
    const second = await db.claimNewGames(start + 60_000);
    expect(second.games).toEqual([]);
    expect(second.retryIn).toBe(db.ANNOUNCE_STALE_MS - 60_000);
    // Once the claim is stale, it takes them over.
    expect((await db.claimNewGames(start + db.ANNOUNCE_STALE_MS)).games).toEqual(first.games);
  });

  it('announces the new games once, to whoever keeps them on', async () => {
    await db.setPushKind('bruno', 'new-game', false);
    sent.length = 0;
    // The migration recorded the games up to v0.8.2: Block Rain and later ones are new.
    expect(await announceNewGames()).toBe(1);
    expect(sent.map((s) => s.endpoint)).toEqual(['https://fcm.googleapis.com/fcm/send/tablet']);
    const { tag, body } = message(sent[0].payload);
    expect(tag).toBe('new-game');
    expect(body).toMatch(/^You can now play “Block Rain”/);
    expect(body).not.toContain('Snake');
    expect(await announceNewGames()).toBe(0);
  });
});
