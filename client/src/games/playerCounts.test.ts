import { describe, expect, it } from 'vitest';
import { findGame } from '.';
import { playerCounts } from './playerCounts';

const counts = (id: string) => playerCounts(findGame(id)!);

describe('playerCounts', () => {
  it('is 1 for single-player games', () => {
    expect(counts('snake')).toEqual([1]);
  });

  it('adds 1 for online games with a single-player mode', () => {
    expect(counts('sudoku')).toEqual([1, 2]);
  });

  it('adds 1 for games against the CPU', () => {
    expect(counts('chess')).toEqual([1, 2]);
    expect(counts('farkle')).toContain(1);
    expect(counts('briscola')).toEqual([1, 2, 4]);
  });

  it('has no 1 for games played only online', () => {
    expect(counts('drawpass')).not.toContain(1);
    expect(counts('papersecrets')).not.toContain(1);
  });
});
