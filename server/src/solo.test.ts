import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SoloResult } from '@veroplay/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truegames-solo-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

const game = (id: string, score: number, seconds = 600): SoloResult => ({ id, gameId: 'snake', level: 'classic', won: false, score, seconds });

beforeAll(() => db.initDb());
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('single-player missions', () => {
  it('saves games once and rewards their missions', async () => {
    await db.recordSolo('guest-1', 'Anna', game('game-0001', 40));
    await db.recordSolo('guest-1', 'Anna', game('game-0001', 40));
    let { missions, completed } = await db.syncMissions('guest-1');
    const fruits = missions.find((m) => m.id === 'solo-snake-fruits-100');
    expect(fruits).toMatchObject({ current: 40, done: false });
    expect(completed).toEqual(['solo-snake-best-20']);

    await db.recordSolo('guest-1', 'Anna', game('game-0002', 65));
    ({ completed } = await db.syncMissions('guest-1'));
    expect(completed.sort()).toEqual(['solo-snake-best-50', 'solo-snake-fruits-100']);
    // 20 + 60 + 20 bonus points, and no online game.
    const stats = await db.playerStats('guest-1');
    expect(stats.total.bonus).toBe(100);
    expect(stats.progress.games).toBe(0);
  });
});
