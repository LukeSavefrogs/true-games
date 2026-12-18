import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truegames-catalog-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

beforeAll(() => db.initDb());
afterAll(() => {
  vi.useRealTimers();
  rmSync(dir, { recursive: true, force: true });
});

const duel = () =>
  db.recordGame(
    'briscola',
    [
      { playerId: 'anna', name: 'Anna', outcome: 'win', points: 3 },
      { playerId: 'bruno', name: 'Bruno', outcome: 'loss', points: 0 },
    ],
    60,
  );

it("counts everyone's games, online and on the device, and keeps favorites apart", async () => {
  await duel();
  await db.recordSolo('carla', 'Carla', [
    { id: 'game-0001', gameId: 'snake', level: 'easy', won: false, score: 5, seconds: 60 },
  ]);
  await db.recordLocal('carla', [
    { id: 'game-0002', gameId: 'briscola', mode: 'cpu' },
    { id: 'game-0003', gameId: 'chess', mode: 'local' },
  ]);
  await db.setFavorite('anna', 'scopa', true);

  const plays = { briscola: 3, chess: 1, snake: 1 };
  expect(await db.catalogPrefs('anna')).toEqual({ favorites: ['scopa'], plays });
  expect(await db.catalogPrefs('someone-new')).toEqual({ favorites: [], plays });

  // The counts are reused for a while, then refreshed.
  await duel();
  expect((await db.catalogPrefs('anna')).plays).toEqual(plays);
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 5 * 60_000 });
  expect((await db.catalogPrefs('anna')).plays).toEqual({ briscola: 5, chess: 1, snake: 1 });
});
