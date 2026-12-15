import { describe, expect, it } from 'vitest';
import { playerCounts } from './registry';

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
