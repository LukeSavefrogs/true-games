import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-profile-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

beforeAll(async () => {
  await db.initDb();
  await db.createAccount(
    { id: 'anna', username: 'Anna_1', email: 'anna@example.com', passwordHash: 'x', lang: null },
    'token-anna',
  );
  await db.recordGame(
    'tictactoe',
    [
      { playerId: 'anna', name: 'Anna_1', outcome: 'win', points: 10 },
      { playerId: 'guest', name: 'Ospite', outcome: 'loss', points: 1 },
    ],
    60,
  );
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('public profile', () => {
  it('shows the look and the stats of an account, whatever the case of its username', async () => {
    expect(await db.publicProfile('aNNa_1')).toMatchObject({
      id: 'anna',
      name: 'Anna_1',
      total: { points: 10, wins: 1, draws: 0, losses: 0, rank: 1 },
      perGame: [{ gameId: 'tictactoe', points: 10, wins: 1 }],
    });
  });

  it('gives away nothing private', async () => {
    const profile = await db.publicProfile('Anna_1');
    expect(Object.keys(profile!).sort()).toEqual([
      'avatar',
      'createdAt',
      'frame',
      'id',
      'name',
      'perGame',
      'title',
      'total',
    ]);
  });

  it('hides the page of an account that is not public, except to its owner', async () => {
    for (const visibility of ['private', 'invisible'] as const) {
      await db.setVisibility('anna', visibility);
      expect(await db.publicProfile('Anna_1')).toBe('hidden');
      expect(await db.publicProfile('Anna_1', 'guest')).toBe('hidden');
      expect(await db.publicProfile('Anna_1', 'anna')).toMatchObject({
        id: 'anna',
        // Their own place, also when invisible: only they get it.
        total: { rank: 1 },
      });
    }
    await db.setVisibility('anna', 'public');
    expect(await db.publicProfile('Anna_1')).toMatchObject({ id: 'anna' });
  });

  it('finds accounts by username only, not guests or emails', async () => {
    expect(await db.publicProfile('nobody')).toBeNull();
    expect(await db.publicProfile('Ospite')).toBeNull();
    expect(await db.publicProfile('anna@example.com')).toBeNull();
  });
});
