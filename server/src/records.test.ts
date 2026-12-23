import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SoloResult } from '@veroplay/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truegames-records-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

let n = 0;
const snake = (level: string, score: number): SoloResult => ({
  id: `game-${++n}`.padEnd(8, '0'),
  gameId: 'snake',
  level,
  won: false,
  score,
  seconds: 10,
});
const sudoku = (level: string, won: boolean, seconds: number): SoloResult => ({
  id: `game-${++n}`.padEnd(8, '0'),
  gameId: 'sudoku',
  level,
  won,
  score: won ? 81 : 30,
  seconds,
});

const tiles = (score: number): SoloResult => ({
  id: `game-${++n}`.padEnd(8, '0'),
  gameId: '2048',
  level: null,
  won: score >= 2048,
  score,
  seconds: 300,
});

const account = (id: string, username: string) =>
  db.createAccount({ id, username, email: `${id}@example.com`, passwordHash: 'x', lang: null }, `token-${id}`);

beforeAll(async () => {
  await db.initDb();
  await account('anna', 'Anna');
  await account('bruno', 'Bruno');
  await account('carla', 'Carla');
  // One send each: play time can't add up faster than the clock.
  await db.recordSolo('anna', 'Anna', [
    snake('easy', 40),
    snake('hard', 12),
    snake('easy', 25),
    sudoku('easy', true, 400),
    sudoku('easy', false, 100),
    sudoku('hard', true, 900),
    tiles(1024),
  ]);
  await db.recordSolo('bruno', 'Bruno', [snake('easy', 55), snake('hard', 9), sudoku('easy', true, 300)]);
  await db.recordSolo('carla', 'Carla', [snake('easy', 40), tiles(512), tiles(256)]);
  await db.recordSolo('guest-1', 'Ospite', [snake('easy', 99)]);
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('single-player records', () => {
  it('ranks the best score of each level apart, accounts only', async () => {
    const easy = await db.soloRecords('snake', 'easy', 'anna');
    expect(easy.rows.map((r) => [r.name, r.value])).toEqual([
      ['Bruno', 55],
      ['Anna', 40],
      ['Carla', 40],
    ]);
    expect(easy.mine).toMatchObject({ value: 40, rank: 2 });
    const hard = await db.soloRecords('snake', 'hard', 'anna');
    expect(hard.rows.map((r) => [r.name, r.value])).toEqual([
      ['Anna', 12],
      ['Bruno', 9],
    ]);
    expect(hard.mine).toMatchObject({ value: 12, rank: 1 });
    expect((await db.soloRecords('snake', 'medium', 'anna')).rows).toEqual([]);
  });

  it('gives guests their own record, with no rank', async () => {
    const res = await db.soloRecords('snake', 'easy', 'guest-1');
    expect(res.rows.some((r) => r.playerId === 'guest-1')).toBe(false);
    expect(res.mine).toMatchObject({ value: 99, rank: null });
    expect((await db.soloRecords('snake', 'hard', 'guest-1')).mine).toBeNull();
  });

  it('counts the shortest won game for timed games', async () => {
    const easy = await db.soloRecords('sudoku', 'easy', 'anna');
    // Anna's lost 100-second game doesn't count.
    expect(easy.rows.map((r) => [r.name, r.value])).toEqual([
      ['Bruno', 300],
      ['Anna', 400],
    ]);
    expect(easy.mine).toMatchObject({ value: 400, rank: 2 });
    expect((await db.soloRecords('sudoku', 'hard', 'bruno')).mine).toBeNull();
  });

  it('limits the ranking to the given players', async () => {
    const res = await db.soloRecords('snake', 'easy', 'carla', 50, ['carla', 'anna']);
    expect(res.rows.map((r) => r.name)).toEqual(['Anna', 'Carla']);
    expect(res.mine).toMatchObject({ value: 40, rank: 1 });
    expect((await db.soloRecords('snake', 'easy', 'carla', 50, [])).rows).toEqual([]);
  });

  it('ranks games without levels', async () => {
    const res = await db.soloRecords('2048', null, 'carla');
    expect(res.rows.map((r) => [r.name, r.value])).toEqual([
      ['Anna', 1024],
      ['Carla', 512],
    ]);
    expect(res.mine).toMatchObject({ value: 512, rank: 2 });
  });

  it('leaves invisible accounts out, and moves the others up', async () => {
    await db.setVisibility('bruno', 'invisible');
    const res = await db.soloRecords('snake', 'easy', 'anna');
    expect(res.rows.map((r) => r.name)).toEqual(['Anna', 'Carla']);
    expect(res.mine).toMatchObject({ value: 40, rank: 1 });
    expect((await db.soloRecords('snake', 'easy', 'bruno')).mine).toMatchObject({ value: 55, rank: null });
    await db.setVisibility('bruno', 'public');
  });
});
