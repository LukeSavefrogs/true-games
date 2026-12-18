import { expect, it, vi } from 'vitest';

// A database where reading everyone's games hangs: only the queries for one player answer.
vi.mock('drizzle-orm/libsql', () => {
  const query = (filtered: boolean): object => ({
    from: () => query(filtered),
    where: (cond: unknown) => query(cond !== undefined),
    orderBy: () => query(filtered),
    groupBy: () => query(filtered),
    // biome-ignore lint/suspicious/noThenProperty: queries are awaited, as Drizzle's are
    then: (done: (rows: object[]) => void) => void (filtered && done([{ gameId: 'scopa', n: 2 }])),
  });
  return { drizzle: () => ({ select: () => query(false) }) };
});
process.env.DATABASE_URL = 'file::memory:';
const { catalogPrefs } = await import('./db');

it("sends the favorites even when counting everyone's games takes too long", async () => {
  // Each of the three tables answers 2 for the player.
  expect(await catalogPrefs('anna')).toEqual({ favorites: ['scopa'], plays: { scopa: 6 }, allPlays: null });
});
