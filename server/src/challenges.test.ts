import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-challenges-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

beforeAll(() => db.initDb());
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const win = (playerId: string, gameId: string, options: Record<string, string | boolean>) =>
  db.recordGame(gameId, [{ playerId, name: playerId, outcome: 'win', points: 10 }], 4 * 60, options);

describe('timed challenges (#164)', () => {
  it('saves the rules of a game and ignores short variants', async () => {
    await win('anna', 'scopa', { mode: 'single', napola: false });
    const done = (await db.syncMissions('anna')).missions.find((m) => m.id === 'fast-scopa');
    expect(done?.done).toBe(false);

    await win('anna', 'scopa', { mode: 'target', napola: false });
    const after = await db.syncMissions('anna');
    expect(after.missions.find((m) => m.id === 'fast-scopa')?.done).toBe(true);
    expect(after.completed).toContain('fast-scopa');
  });
});
