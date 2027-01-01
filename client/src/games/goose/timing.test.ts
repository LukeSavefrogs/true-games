import { goose, gooseRoll, type GooseState } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { effectsReached, stopsOnEffect } from './timing';

/** Squares the pawn stops on while it walks. */
function stops(from: number, dice: [number, number]): number[] {
  const start = goose.setup(['a', 'b']) as GooseState;
  const last = gooseRoll({ ...start, pos: [from, 0] }, dice).last!;
  return last.path.filter((_, i) => stopsOnEffect(last, i + 1));
}

describe('stops on the special squares', () => {
  it('stops on the goose it lands on', () => {
    expect(stops(3, [1, 1])).toEqual([5]);
  });

  it('stops on every goose of a chain', () => {
    expect(stops(36, [4, 5])).toEqual([45, 54]);
  });

  it('stops before a jump, forwards or backwards', () => {
    expect(stops(3, [1, 2])).toEqual([6]);
    expect(stops(40, [1, 2])).toEqual([43]);
  });

  it('stops on a goose, then before the jump it leads to', () => {
    expect(stops(1, [3, 1])).toEqual([5, 9, 13]);
  });

  it('does not stop on a square it only passes over', () => {
    expect(stops(3, [3, 4])).toEqual([]);
  });

  it('stops on a goose reached after bouncing off the finish', () => {
    expect(stops(60, [3, 4])[0]).toBe(59);
  });

  it('tells the squares only once they are reached', () => {
    const start = goose.setup(['a', 'b']) as GooseState;
    const last = gooseRoll({ ...start, pos: [36, 0] }, [4, 5]).last!;
    expect([0, 8, 9, 17, 18, 27].map((step) => effectsReached(last, step).length)).toEqual([0, 0, 1, 1, 2, 2]);
  });
});
