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
      if (sub.endpoint.includes('gone')) throw new real.WebPushError('Gone', 410, {}, '', sub.endpoint);
      sent.push({ endpoint: sub.endpoint, payload });
      return { statusCode: 201, body: '', headers: {} };
    }),
  };
});

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-push-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');
const { notify, pushMessage } = await import('./push');

const keys = { p256dh: 'key', auth: 'secret' };

beforeAll(async () => {
  await db.initDb();
  await db.createAccount({ id: 'anna', username: 'Anna', email: 'anna@example.com', passwordHash: 'x', lang: 'en' }, 'session-anna');
  await db.createAccount({ id: 'bruno', username: 'Bruno', email: 'bruno@example.com', passwordHash: 'x', lang: null }, 'session-bruno');
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('push notifications', () => {
  it('writes the texts in the player language', async () => {
    const invite = { kind: 'invite', name: 'Bruno', gameId: 'tris', code: 'ABCD', marathon: false, team: false } as const;
    expect(await pushMessage(invite, 'en')).toEqual({
      title: 'Invitation to play',
      body: 'Bruno invites you to play Tic-Tac-Toe',
      url: '/room/ABCD',
      tag: 'invite-ABCD',
    });
    expect((await pushMessage(invite, null)).body).toBe('Bruno ti invita a giocare a Tris');
    expect((await pushMessage({ kind: 'friend-request', name: 'Anna' }, 'es')).body).toBe('Anna quiere añadirte a sus amigos');
  });

  it('reaches every device of the account and drops the expired ones', async () => {
    await db.addPushSubscription('anna', 'session-anna', { endpoint: 'https://push.example/phone', ...keys });
    await db.addPushSubscription('anna', 'session-anna', { endpoint: 'https://push.example/gone', ...keys });
    expect(await notify('anna', { kind: 'friend-accepted', name: 'Bruno' })).toBe(1);
    expect(sent.map((s) => s.endpoint)).toEqual(['https://push.example/phone']);
    expect(JSON.parse(sent[0].payload).body).toBe('Bruno accepted your friend request');
    expect((await db.pushTargets('anna')).targets.map((t) => t.endpoint)).toEqual(['https://push.example/phone']);
    expect(await notify('bruno', { kind: 'friend-request', name: 'Anna' })).toBe(0);
  });

  it('moves a device to the account that subscribed last, and stops at logout', async () => {
    await db.addPushSubscription('bruno', 'session-bruno', { endpoint: 'https://push.example/phone', ...keys });
    expect(await db.hasPushSubscription('anna', 'https://push.example/phone')).toBe(false);
    expect(await db.hasPushSubscription('bruno', 'https://push.example/phone')).toBe(true);
    // Only the owner can turn it off.
    expect(await db.removePushSubscription('anna', 'https://push.example/phone')).toBe(false);
    await db.deleteSession('session-bruno');
    expect((await db.pushTargets('bruno')).targets).toEqual([]);
  });
});
