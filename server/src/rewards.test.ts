import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { levelFor } from '@veroplay/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The database module connects when imported: point it to a temporary file first.
const dir = mkdtempSync(join(tmpdir(), 'truesave-rewards-'));
process.env.DATABASE_URL = `file:${join(dir, 'test.db')}`;
const db = await import('./db');

/** Fewest points of a level. */
const pointsFor = (level: number) => {
  let points = 0;
  while (levelFor(points) < level) points++;
  return points;
};

const equipped = vi.fn();
const worn = async (id: string) => {
  const account = await db.accountById(id);
  return account && { title: account.title, frame: account.frame };
};
const win = (playerId: string, points: number) =>
  db.recordGame('tictactoe', [{ playerId, name: playerId, outcome: 'win', points }], 60);

let n = 0;
let id = '';

beforeAll(async () => {
  await db.initDb();
  db.onRewardsEquipped(equipped);
});
beforeEach(async () => {
  equipped.mockClear();
  id = `player-${++n}`;
  await db.createAccount(
    { id, username: `Player_${n}`, email: `p${n}@example.com`, passwordHash: 'x', lang: null },
    `token-${n}`,
  );
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('rewards equipped on levelling up', () => {
  it('wears the title and frame a game unlocks', async () => {
    await win(id, pointsFor(5) - 1);
    expect(await worn(id)).toEqual({ title: null, frame: null });
    expect(equipped).not.toHaveBeenCalled();
    await win(id, 1);
    expect(await worn(id)).toEqual({ title: 'apprentice', frame: 'wood' });
    expect(equipped).toHaveBeenCalledExactlyOnceWith(id, { title: 'apprentice', frame: 'wood' });
  });

  it('keeps what the player chose until the next milestone', async () => {
    await win(id, pointsFor(5));
    await db.setReward(id, 'title', null);
    await win(id, pointsFor(9) - pointsFor(5));
    expect(await worn(id)).toEqual({ title: null, frame: 'wood' });
    await db.recordBonus(id, id, `marathon:${id}`, pointsFor(10) - pointsFor(9));
    expect(await worn(id)).toEqual({ title: 'challenger', frame: 'bronze' });
  });

  it('counts the bonus of the missions', async () => {
    await win(id, pointsFor(5) - 1);
    const { completed } = await db.syncMissions(id);
    expect(completed.length).toBeGreaterThan(0);
    expect(await worn(id)).toEqual({ title: 'apprentice', frame: 'wood' });
  });

  it('misses no milestone when points arrive together', async () => {
    const half = Math.ceil(pointsFor(5) / 2);
    await Promise.all([win(id, half), db.recordBonus(id, id, `marathon:${id}`, half)]);
    expect(await worn(id)).toEqual({ title: 'apprentice', frame: 'wood' });
  });

  it('gives nothing to guests', async () => {
    await win('guest', pointsFor(5));
    expect(await worn('guest')).toBeNull();
    expect(equipped).not.toHaveBeenCalled();
  });
});
