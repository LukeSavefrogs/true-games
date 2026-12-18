import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FarkleState } from '@veroplay/shared';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { Lobby } from './lobby';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truegames-dice-'));
const url = `file:${join(dir, 'test.db')}`;
process.env.DATABASE_URL = url;
const db = await import('./db');

beforeAll(() => db.initDb());
afterAll(() => rmSync(dir, { recursive: true, force: true }));
afterEach(() => vi.restoreAllMocks());

/** Makes the next dice show these faces, over and over. */
function rig(faces: number[]) {
  let i = 0;
  vi.spyOn(Math, 'random').mockImplementation(() => (faces[i++ % faces.length] - 1) / 6 + 0.01);
}

it('tells who rolled which dice, farkles included', () => {
  const rolled = vi.fn();
  const lobby = new Lobby({ changed: vi.fn(), finished: vi.fn(), closed: vi.fn(), reacted: vi.fn(), rolled });
  const res = lobby.create('a', 's-a', 'A', null, 'farkle');
  if (!res.ok) throw new Error(res.error);
  const room = res.value;
  lobby.join('b', 's-b', 'B', null, room.code);
  expect(lobby.start('a')).toBeNull();
  const [first, second] = (room.state as FarkleState).players;

  rig([1, 2, 3, 4, 6, 6]);
  expect(lobby.move(first, { type: 'roll' })).toBeNull();
  expect(lobby.move(first, { type: 'keep', picks: [0], then: 'bank' })).toBeNull();
  rig([2, 3, 4, 6, 6, 2]);
  expect(lobby.move(second, { type: 'roll' })).toBeNull();
  expect((room.state as FarkleState).last?.event).toBe('farkle');

  // Banking rolls nothing.
  expect(rolled.mock.calls.map(([, player, dice]) => [player, dice])).toEqual([
    [first, [1, 2, 3, 4, 6, 6]],
    [second, [2, 3, 4, 6, 6, 2]],
  ]);
});

it('saves the rolls', async () => {
  await db.recordRoll('farkle', 'a', [3, 3, 5, 5, 6, 6]);
  const conn = db.connect(url);
  const rows = await conn.db.select().from(conn.tables.diceRolls);
  await conn.close();
  expect(rows).toMatchObject([{ gameId: 'farkle', playerId: 'a', dice: '335566' }]);
});
