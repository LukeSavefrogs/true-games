import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { LocalGame } from '@veroplay/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truegames-local-'));
const url = `file:${join(dir, 'test.db')}`;
process.env.DATABASE_URL = url;
const db = await import('./db');
const { localGame, payload } = await import('./schemas');

beforeAll(() => db.initDb());
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const chess: LocalGame = { id: 'game-0001', gameId: 'chess', mode: 'cpu' };

it('saves games played on the device once per player and id', async () => {
  await db.recordLocal('guest-1', [chess, { id: 'game-0002', gameId: 'tictactoe', mode: 'local' }]);
  // Sent again (a lost reply).
  await db.recordLocal('guest-1', [chess]);
  await db.recordLocal('guest-2', [chess]);
  await db.recordLocal('guest-2', []);
  const conn = db.connect(url);
  const rows = await conn.db.select().from(conn.tables.localGames);
  await conn.close();
  expect(rows.map((r) => `${r.playerId} ${r.gameId} ${r.mode}`).sort()).toEqual([
    'guest-1 chess cpu',
    'guest-1 tictactoe local',
    'guest-2 chess cpu',
  ]);
});

it('accepts only real games and modes', () => {
  expect(payload(localGame, { ...chess, extra: 1 })).toEqual(chess);
  for (const bad of [{ id: 'x' }, { gameId: 'nope' }, { gameId: 'snake' }, { mode: 'solo' }])
    expect(payload(localGame, { ...chess, ...bad })).toBeNull();
});
