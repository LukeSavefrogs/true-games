import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SoloResult } from '@veroplay/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truegames-solo-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

const game = (id: string, score: number, seconds = 600): SoloResult => ({
  id,
  gameId: 'snake',
  level: 'classic',
  won: false,
  score,
  seconds,
});

beforeAll(() => db.initDb());
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('single-player missions', () => {
  it('saves games once and rewards their missions', async () => {
    let res = await db.recordSolo('guest-1', 'Anna', [game('game-0001', 40), game('game-0002', 65)]);
    expect(res).toMatchObject({ saved: ['game-0001', 'game-0002'], refused: [], added: 2 });
    const { missions, completed } = await db.syncMissions('guest-1');
    expect(missions.find((m) => m.id === 'solo-snake-fruits-500')).toMatchObject({ current: 105, done: false });
    expect(completed.sort()).toEqual(['solo-snake-best-20', 'solo-snake-best-50', 'solo-snake-fruits-100']);
    // 20 + 60 + 20 bonus points, and no online game.
    const stats = await db.playerStats('guest-1');
    expect(stats.total.bonus).toBe(100);
    expect(stats.progress.games).toBe(0);

    // Sent again (a lost reply): nothing new.
    res = await db.recordSolo('guest-1', 'Anna', [game('game-0001', 40, 0)]);
    expect(res.added).toBe(0);
  });

  it('keeps the levels cleared, for the missions that ask for them', async () => {
    const bricks = { id: 'game-0008', gameId: 'brickbreaker', level: 'hard', won: false, score: 9000, seconds: 900 };
    await db.recordSolo('guest-4', 'Dora', [{ ...bricks, gameId: 'brickbreaker', cleared: 7 }]);
    const { missions } = await db.syncMissions('guest-4');
    const of = (id: string) => missions.find((m) => m.id === `solo-brickbreaker-${id}`);
    expect(of('level-5')).toMatchObject({ current: 5, done: true });
    expect(of('level-10')).toMatchObject({ current: 7, done: false });
    expect(of('hard-level-10')).toMatchObject({ current: 7, done: false });
  });

  it('refuses more play time than the real time since the previous games', async () => {
    await db.recordSolo('guest-2', 'Bruno', [game('game-0003', 10, 60)]);
    const res = await db.recordSolo('guest-2', 'Bruno', [game('game-0004', 10, 30), game('game-0005', 10, 600)]);
    expect(res).toMatchObject({ saved: ['game-0004'], refused: ['game-0005'], added: 1 });
  });

  it('gives a first send at most the longest game', async () => {
    const res = await db.recordSolo('guest-3', 'Carla', [game('game-0006', 10, 7200), game('game-0007', 10, 7200)]);
    expect(res).toMatchObject({ saved: ['game-0006'], refused: ['game-0007'] });
  });
});
