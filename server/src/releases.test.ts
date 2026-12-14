import { describe, expect, it } from 'vitest';
import { newReleases } from './releases';

const addedAt = { briscola: '2026-12-01T10:00:00+01:00', scopa: '2026-12-10T10:00:00+01:00' };
const now = '2026-12-20T09:00:00.000Z';

describe('newReleases', () => {
  it('keeps the merge time of the games already here on the first run', () => {
    expect(newReleases([], addedAt, now)).toEqual([
      { gameId: 'briscola', liveAt: addedAt.briscola },
      { gameId: 'scopa', liveAt: addedAt.scopa },
    ]);
  });

  it('records a new game as live now', () => {
    expect(newReleases(['briscola'], addedAt, now)).toEqual([{ gameId: 'scopa', liveAt: now }]);
  });

  it('records nothing when every game is known', () => {
    expect(newReleases(['briscola', 'scopa', 'old'], addedAt, now)).toEqual([]);
  });
});
