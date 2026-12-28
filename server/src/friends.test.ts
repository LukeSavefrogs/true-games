import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-friends-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

const account = (id: string, username: string) =>
  db.createAccount({ id, username, email: `${id}@example.com`, passwordHash: 'x', lang: null }, `token-${id}`);

beforeAll(async () => {
  await db.initDb();
  await account('anna', 'Anna');
  await account('bruno', 'Bruno_99');
  await account('carla', 'Carla');
  await account('annalisa', 'Annalisa');
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('friends', () => {
  it('searches accounts by username, without yourself', async () => {
    expect((await db.searchUsers('anna', 'ann')).map((u) => u.name)).toEqual(['Annalisa']);
    expect((await db.searchUsers('carla', 'ANN')).map((u) => u.name)).toEqual(['Anna', 'Annalisa']);
    // "_" is a letter of usernames, not a wildcard.
    expect((await db.searchUsers('anna', 'o_')).map((u) => u.name)).toEqual(['Bruno_99']);
    expect(await db.searchUsers('anna', 'a_n')).toEqual([]);
    expect(await db.searchUsers('anna', 'a')).toEqual([]);
  });

  it('sends, accepts and removes requests', async () => {
    expect(await db.requestFriend('anna', 'anna')).toEqual({ error: "You can't add yourself" });
    expect(await db.requestFriend('anna', 'nobody')).toEqual({ error: 'Player not found' });
    expect(await db.requestFriend('anna', 'bruno')).toEqual({ accepted: false });
    expect(await db.requestFriend('anna', 'bruno')).toEqual({ error: 'Request already sent' });
    expect((await db.searchUsers('carla', 'bru'))[0].relation).toBe('none');
    expect((await db.searchUsers('anna', 'bru'))[0].relation).toBe('sent');
    expect((await db.searchUsers('bruno', 'anna'))[0].relation).toBe('received');

    const pending = await db.friendLinks('bruno');
    expect(pending.incoming.map((u) => u.name)).toEqual(['Anna']);
    expect(pending.friends).toEqual([]);
    expect(await db.areFriends('anna', 'bruno')).toBe(false);

    expect(await db.respondFriend('anna', 'bruno', true)).toBe(false);
    expect(await db.respondFriend('bruno', 'anna', true)).toBe(true);
    expect(await db.areFriends('bruno', 'anna')).toBe(true);
    expect(await db.friendIds('anna')).toEqual(['bruno']);
    expect(await db.requestFriend('bruno', 'anna')).toEqual({ error: 'You are already friends' });
    expect((await db.friendLinks('anna')).friends).toEqual([{ id: 'bruno', name: 'Bruno_99', avatar: null, level: 1 }]);

    await db.removeFriend('bruno', 'anna');
    expect(await db.friendIds('anna')).toEqual([]);
  });

  it('confirms when both ask, and forgets refused requests', async () => {
    expect(await db.requestFriend('carla', 'anna')).toEqual({ accepted: false });
    expect(await db.requestFriend('anna', 'carla')).toEqual({ accepted: true });
    expect(await db.areFriends('anna', 'carla')).toBe(true);

    await db.requestFriend('annalisa', 'carla');
    expect(await db.respondFriend('carla', 'annalisa', false)).toBe(true);
    expect((await db.friendLinks('annalisa')).outgoing).toEqual([]);
  });

  it('ranks only the player and their friends, also without games', async () => {
    await db.recordGame(
      'tictactoe',
      [
        { playerId: 'carla', name: 'Carla', outcome: 'win', points: 10 },
        { playerId: 'bruno', name: 'Bruno_99', outcome: 'loss', points: 1 },
      ],
      60,
    );
    const rows = await db.leaderboard(null, 50, ['anna', ...(await db.friendIds('anna'))]);
    expect(rows.map((r) => [r.name, r.points])).toEqual([
      ['Carla', 10],
      ['Anna', 0],
    ]);
    expect(await db.leaderboard('tictactoe', 50, [])).toEqual([]);
  });
});

describe('crossed requests', () => {
  it('keeps one row per couple when both ask at the same time', async () => {
    await account('dario', 'Dario');
    await account('elena', 'Elena');
    const [a, b] = await Promise.all([db.requestFriend('dario', 'elena'), db.requestFriend('elena', 'dario')]);
    expect([a, b]).toContainEqual({ accepted: true });
    expect(await db.friendIds('dario')).toEqual(['elena']);
    expect(await db.friendLinks('elena')).toMatchObject({ incoming: [], outgoing: [] });
  });

  it('tells whether there was something to remove', async () => {
    expect(await db.removeFriend('dario', 'elena')).toBe(true);
    expect(await db.removeFriend('dario', 'elena')).toBe(false);
  });
});

describe('usernames', () => {
  it('names the accounts and leaves guests out', async () => {
    expect(await db.usernames(['anna', 'guest', 'bruno'])).toEqual(
      new Map([
        ['anna', 'Anna'],
        ['bruno', 'Bruno_99'],
      ]),
    );
    expect(await db.usernames([])).toEqual(new Map());
  });
});
