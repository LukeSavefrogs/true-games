import { describe, expect, it } from 'vitest';
import { newGames, newReleases } from './releases';

const addedAt = { briscola: '2026-12-01T10:00:00+01:00', scopa: '2026-12-10T10:00:00+01:00' };
const now = '2026-12-20T09:00:00.000Z';

describe('newReleases', () => {
  it('keeps the merge time of the games deployed on push, on the first run', () => {
    expect(newReleases([], addedAt, now)).toEqual([
      { gameId: 'briscola', liveAt: addedAt.briscola },
      { gameId: 'scopa', liveAt: addedAt.scopa },
    ]);
  });

  it('records a game merged after the push deploys as live now, even on the first run', () => {
    expect(newReleases([], { ...addedAt, domino: '2026-12-14T22:59:39+01:00' }, now)).toContainEqual({
      gameId: 'domino',
      liveAt: now,
    });
  });

  it('records a new game as live now', () => {
    expect(newReleases(['briscola'], addedAt, now)).toEqual([{ gameId: 'scopa', liveAt: now }]);
  });

  it('records nothing when every game is known', () => {
    expect(newReleases(['briscola', 'scopa'], addedAt, now)).toEqual([]);
  });
});

describe('newGames', () => {
  const games = { ...addedAt, blocks: '2026-12-18T13:36:55+01:00' };

  it('gives the games not announced yet, oldest first', () => {
    expect(newGames(['briscola'], { ...games, snake: '2026-12-14T10:00:00+01:00' })).toEqual([
      'scopa',
      'snake',
      'blocks',
    ]);
  });

  it('gives nothing when every game is announced', () => {
    expect(newGames(['briscola', 'scopa', 'blocks'], games)).toEqual([]);
  });
});
