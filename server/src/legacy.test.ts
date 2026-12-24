import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AVATARS,
  FRAMES,
  games,
  RENAMED_AVATARS,
  RENAMED_FRAMES,
  RENAMED_GAMES,
  RENAMED_TITLES,
  TITLES,
} from '@veroplay/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RoomSnapshot } from './lobby';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truegames-legacy-'));
const url = `file:${join(dir, 'test.db')}`;
process.env.DATABASE_URL = url;
const db = await import('./db');
const { RENAMED_WORDS, renameGameData, renameRoom } = await import('./legacy');
const { Lobby } = await import('./lobby');
const {
  equippedAvatar,
  equippedFrame,
  equippedTitle,
  favoritePayload,
  leaderboardPayload,
  lenient,
  localGame,
  payload,
} = await import('./schemas');
const conn = db.connect(url);
const { results, localGames, users, favorites, missionRewards, gameReleases, gameAnnouncements } = conn.tables;

const at = '2026-12-20 10:00:00';
const result = { playerId: 'anna', outcome: 'win' as const, points: 10, playedAt: at };

beforeAll(async () => {
  await conn.migrate();
  // As an older server left it.
  await conn.db.insert(conn.tables.players).values({ id: 'anna', name: 'Anna', createdAt: at });
  await conn.db.insert(results).values([
    { ...result, gameId: 'tris', options: '{}' },
    { ...result, gameId: 'burraco', options: '{"target":"rapida"}' },
    { ...result, gameId: 'scopa', options: '{"assoPigliaTutto":true,"mode":"target"}' },
    { ...result, gameId: 'chess', options: null },
  ]);
  await conn.db
    .insert(localGames)
    .values({ playerId: 'anna', id: 'game-0001', gameId: 'oca', mode: 'cpu', playedAt: at });
  const account = { passwordHash: 'x', createdAt: at };
  await conn.db.insert(users).values([
    {
      ...account,
      id: 'anna',
      username: 'Anna',
      usernameKey: 'anna',
      email: 'a@x.it',
      avatar: 'gatto',
      title: 'gran-maestro',
      frame: 'oro',
    },
    { ...account, id: 'bruno', username: 'Bruno', usernameKey: 'bruno', email: 'b@x.it', avatar: 'robot' },
  ]);
  await conn.db.insert(favorites).values([
    { playerId: 'anna', gameId: 'dama', createdAt: at },
    { playerId: 'anna', gameId: 'checkers', createdAt: at },
    { playerId: 'bruno', gameId: 'dama', createdAt: at },
  ]);
  const reward = { playerId: 'anna', points: 50, completedAt: at };
  await conn.db.insert(missionRewards).values([
    { ...reward, missionId: 'master-tris' },
    { ...reward, missionId: 'fast-5-forza4' },
    { ...reward, missionId: 'daily:2026-12-20:play-segreti' },
    { ...reward, missionId: 'master-chess' },
    { ...reward, missionId: 'tournament:tris' },
    // Completed again on the new server before the old row was renamed: counts once.
    { ...reward, missionId: 'quick-dama' },
    { ...reward, missionId: 'quick-checkers' },
  ]);
  await conn.db.insert(gameReleases).values({ gameId: 'tris', liveAt: '2026-12-13T00:00:00.000Z' });
  await db.initDb();
});
afterAll(async () => {
  await conn.close();
  rmSync(dir, { recursive: true, force: true });
});

const saved = async () => ({
  results: (await conn.db.select().from(results).orderBy(results.id)).map((r) => [r.gameId, r.options]),
  local: (await conn.db.select().from(localGames)).map((r) => r.gameId),
  looks: (await conn.db.select().from(users).orderBy(users.id)).map((u) => [u.avatar, u.title, u.frame]),
  favorites: (await conn.db.select().from(favorites)).map((f) => `${f.playerId} ${f.gameId}`).sort(),
  missions: (await conn.db.select().from(missionRewards)).map((m) => m.missionId).sort(),
});

describe('saved ids', () => {
  it('are renamed at start, and only once', async () => {
    const expected = {
      results: [
        ['tictactoe', '{}'],
        ['burraco', '{"target":"quick"}'],
        ['scopa', '{"aceTakesAll":true,"mode":"target"}'],
        ['chess', null],
      ],
      local: ['goose'],
      looks: [
        ['cat', 'grandmaster', 'gold'],
        ['robot', null, null],
      ],
      favorites: ['anna checkers', 'bruno checkers'],
      missions: [
        'daily:2026-12-20:play-papersecrets',
        'fast-5-line4',
        'master-chess',
        'master-tictactoe',
        'quick-checkers',
        'tournament:tris',
      ],
    };
    expect(await saved()).toEqual(expected);
    await db.renameSavedIds();
    expect(await saved()).toEqual(expected);
  });

  it('keep when a game went live, and that it was announced', async () => {
    const releases = await conn.db.select().from(gameReleases);
    expect(releases.find((r) => r.gameId === 'tictactoe')?.liveAt).toBe('2026-12-13T00:00:00.000Z');
    const announced = (await conn.db.select().from(gameAnnouncements)).map((r) => r.gameId);
    expect(announced).toEqual(expect.arrayContaining(['tictactoe', 'checkers', 'goose', 'line4']));
    const { games: fresh } = await db.claimNewGames();
    for (const id of Object.values(RENAMED_GAMES)) if (announced.includes(id)) expect(fresh).not.toContain(id);
  });
});

it('no old name is still in use, nor is one the new name of another', () => {
  const current = [
    [RENAMED_GAMES, Object.keys(games)],
    [RENAMED_AVATARS, AVATARS.map((a) => a.id)],
    [RENAMED_TITLES, TITLES.map((r) => r.id)],
    [RENAMED_FRAMES, FRAMES.map((r) => r.id)],
  ] as const;
  for (const [renamed, ids] of current) for (const old of Object.keys(renamed)) expect(ids).not.toContain(old);
  for (const words of Object.values(RENAMED_WORDS))
    for (const name of Object.values(words)) expect(words).not.toHaveProperty(name);
});

describe('rooms saved by an older server', () => {
  const look = { avatar: 'gatto', title: 'mito', frame: 'legno' };
  const old = (gameId: string, state: unknown, more: object = {}) =>
    ({
      code: 'ABCD',
      gameId,
      hostId: 'a',
      players: ['a', 'b'].map((id) => ({ id, name: id === 'a' ? 'oca' : 'B', ...look })),
      status: 'playing',
      state,
      result: null,
      awarded: null,
      round: 1,
      activeMs: 0,
      options: {},
      partners: [],
      marathon: null,
      ...more,
    }) as unknown as RoomSnapshot;

  it('go on with the current names', () => {
    const lobby = new Lobby({ onChange: () => {}, onResult: () => {} } as never);
    const board = Array(9).fill(null);
    expect(lobby.restore(old('tris', { players: ['a', 'b'], board, turn: 0, winner: null, line: null }))).toBe(true);
    const view = lobby.awayGame('a');
    expect(view).toEqual({ code: 'ABCD', gameId: 'tictactoe' });
  });

  it('rename looks, picks and options, but not the names of players', () => {
    const s = renameRoom(
      old('burraco', null, {
        options: { target: 'lunga' },
        marathon: { length: 3, picks: ['scopa', 'forza4'], results: [], options: [{ assoPigliaTutto: true }, {}] },
        tournament: {
          size: 6,
          entrants: [{ id: 'a', name: 'oca', ...look }],
          bracket: null,
          played: {},
          outcome: null,
        },
      }),
    );
    const now = { id: 'a', name: 'oca', avatar: 'cat', title: 'myth', frame: 'wood' };
    expect(s.players[0]).toEqual(now);
    expect(s.tournament!.entrants).toEqual([now]);
    expect(s.options).toEqual({ target: 'long' });
    expect(s.marathon).toMatchObject({ picks: ['scopa', 'line4'], options: [{ aceTakesAll: true }, {}] });
    expect(renameRoom(s)).toEqual(s);
  });

  it('rename cards and events, but not what a player typed', () => {
    expect(renameGameData('scopa', { table: [{ suit: 'denari', rank: 7 }], awards: { carte: 1, denari: 0 } })).toEqual({
      table: [{ suit: 'coins', rank: 7 }],
      awards: { cards: 1, coins: 0 },
    });
    expect(renameGameData('habanero', { pending: { card: { kind: 'ruba' }, sputa: [0] } })).toEqual({
      pending: { card: { kind: 'steal' }, spit: [0] },
    });
    expect(renameGameData('hangman', { category: 'tutte', word: 'cibi', hint: 'animali' })).toEqual({
      category: 'all',
      word: 'cibi',
      hint: 'animali',
    });
    expect(renameGameData('chess', { any: 'oca' })).toEqual({ any: 'oca' });
  });
});

it('old names from open tabs are understood', () => {
  expect(payload(favoritePayload, { gameId: 'dama', favorite: true })?.gameId).toBe('checkers');
  expect(payload(localGame, { id: 'game-0001', gameId: 'oca', mode: 'cpu' })?.gameId).toBe('goose');
  expect(lenient(leaderboardPayload, { gameId: 'forza4' }).gameId).toBe('line4');
  expect(equippedAvatar.parse('lupo')).toBe('wolf');
  expect(equippedTitle.parse('campione')).toBe('champion');
  expect(equippedFrame.parse('cosmo')).toBe('cosmos');
  expect(equippedAvatar.parse(null)).toBeNull();
  expect(equippedAvatar.safeParse(3).success).toBe(false);
});
