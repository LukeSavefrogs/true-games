import { describe, expect, it } from 'vitest';
import { ADDED_AT, ONLINE_SINCE, playerCounts } from './registry';

describe('playerCounts', () => {
  it('is 1 for single-player games', () => {
    expect(playerCounts('snake')).toEqual([1]);
  });

  it('adds 1 for online games with a single-player mode', () => {
    expect(playerCounts('sudoku')).toEqual([1, 2]);
  });

  it('skips the counts the rules refuse', () => {
    expect(playerCounts('briscola')).toEqual([2, 4]);
    expect(playerCounts('scartino')).toEqual([2, 3, 4, 5, 6]);
  });
});

describe('ADDED_AT and ONLINE_SINCE', () => {
  const dates = Object.entries({ ...ADDED_AT, ...Object.fromEntries(Object.entries(ONLINE_SINCE).map(([g, at]) => [`${g} (online)`, at])) });

  it('are UTC times written by `npm run stamp`', () => {
    for (const [game, at] of dates) expect(at, game).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  });

  it('are not in the future (stamp the merge time with `npm run stamp`)', () => {
    for (const [game, at] of dates) expect(Date.parse(at), game).toBeLessThanOrEqual(Date.now());
  });
});
