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
    expect(await db.requestFriend('anna', 'anna')).toEqual({ error: 'Non puoi aggiungere te stesso' });
    expect(await db.requestFriend('anna', 'nobody')).toEqual({ error: 'Giocatore non trovato' });
    expect(await db.requestFriend('anna', 'bruno')).toEqual({ accepted: false });
    expect(await db.requestFriend('anna', 'bruno')).toEqual({ error: 'Richiesta già inviata' });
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
    expect(await db.requestFriend('bruno', 'anna')).toEqual({ error: 'Siete già amici' });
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

describe('visibility', () => {
  it('is public until changed', async () => {
    expect((await db.accountById('anna'))?.visibility).toBe('public');
  });

  it('leaves private accounts out of the search, but not of the rankings', async () => {
    await db.setVisibility('carla', 'private');
    // Not even their friends find them.
    expect(await db.searchUsers('anna', 'carla')).toEqual([]);
    expect(await db.searchUsers('bruno', 'carla')).toEqual([]);
    expect((await db.leaderboard(null)).map((r) => r.name)).toEqual(['Carla', 'Bruno_99']);
    expect((await db.friendLinks('anna')).friends.map((f) => f.name)).toEqual(['Carla']);
  });

  it('leaves invisible accounts out of every ranking, and moves the others up', async () => {
    await db.setVisibility('carla', 'invisible');
    expect(await db.searchUsers('anna', 'carla')).toEqual([]);
    for (const game of [null, 'tictactoe']) {
      expect((await db.leaderboard(game)).map((r) => r.name)).toEqual(['Bruno_99']);
      // Among friends too, overall and in one game.
      expect((await db.leaderboard(game, 50, ['bruno', 'carla'])).map((r) => r.name)).toEqual(['Bruno_99']);
    }
    const friends = ['anna', 'carla'];
    expect((await db.leaderboard(null, 50, friends)).map((r) => r.name)).toEqual(['Anna']);
    expect((await db.playerStats('bruno')).total.rank).toBe(1);
    // Without games they aren't added at the bottom either.
    await db.setVisibility('anna', 'invisible');
    expect(await db.leaderboard(null, 50, friends)).toEqual([]);
    await db.setVisibility('anna', 'public');
    await db.setVisibility('carla', 'public');
  });
});

describe('place of an invisible player', () => {
  it('is told apart, and changes nothing for the others', async () => {
    expect(await db.hiddenPlace('bruno', null)).toBeNull(); // in the ranking already
    await db.setVisibility('bruno', 'invisible');
    const before = await db.leaderboard(null);
    expect(before.map((r) => r.name)).toEqual(['Carla']);
    // Behind Carla, as when he was visible.
    expect(await db.hiddenPlace('bruno', null)).toEqual({ rank: 2, points: 1 });
    expect(await db.hiddenPlace('bruno', 'tictactoe')).toEqual({ rank: 2, points: 1 });
    expect(await db.hiddenPlace('bruno', 'chess')).toBeNull();
    expect((await db.playerStats('bruno')).total.rank).toBe(2);

    // Ahead of Carla: she keeps her place, and another invisible player doesn't count.
    await db.recordBonus('bruno', 'Bruno_99', 'marathon:test', 50);
    expect(await db.hiddenPlace('bruno', null)).toEqual({ rank: 1, points: 51 });
    expect(await db.leaderboard(null)).toEqual(before);
    expect((await db.playerStats('carla')).total.rank).toBe(1);
    await db.setVisibility('carla', 'invisible');
    expect(await db.hiddenPlace('carla', null)).toEqual({ rank: 1, points: 10 });
    await db.setVisibility('carla', 'public');
    // Among friends only them count.
    expect(await db.hiddenPlace('bruno', 'tictactoe', ['bruno', 'anna'])).toEqual({ rank: 1, points: 1 });
    await db.setVisibility('bruno', 'public');
  });

  it('is not given to guests or players without games', async () => {
    expect(await db.hiddenPlace('guest', null)).toBeNull();
    await db.setVisibility('anna', 'invisible');
    expect(await db.hiddenPlace('anna', null)).toBeNull();
    await db.setVisibility('anna', 'public');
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
