import { afterEach, describe, expect, it, vi } from 'vitest';
import { GOOSE_GOAL, GOOSE_SQUARES, GOOSE_WELL_TURNS, goose, gooseRoll, type GooseState } from './goose';

const state = (over: Partial<GooseState> = {}): GooseState => ({ ...goose.setup(['a', 'b']), ...over });

afterEach(() => vi.restoreAllMocks());

describe('goose board', () => {
  it('sends every jump to a plain square, and ladders to their other end', () => {
    for (const [at, sq] of Object.entries(GOOSE_SQUARES)) {
      if (!('to' in sq)) continue;
      if (sq.kind === 'ladder') {
        expect(GOOSE_SQUARES[sq.to]).toEqual({ kind: 'ladder', to: Number(at) });
        continue;
      }
      expect(GOOSE_SQUARES[sq.to]).toBeUndefined();
      expect(sq.to).toBeGreaterThan(0);
      expect(sq.to).toBeLessThan(GOOSE_GOAL);
    }
  });

  it('moves forward with jumps and backward with penalties', () => {
    for (const [at, sq] of Object.entries(GOOSE_SQUARES)) {
      if (!('to' in sq) || sq.kind === 'ladder') continue;
      const forward = sq.kind === 'bridge' || sq.kind === 'forward';
      expect(sq.to > Number(at)).toBe(forward);
    }
  });
});

describe('goose moves', () => {
  it('moves by the sum of the dice and passes the turn', () => {
    const s = gooseRoll(state(), [1, 2]);
    expect(s.pos).toEqual([3, 0]);
    expect(s.last?.path).toEqual([1, 2, 3]);
    expect(s.turn).toBe(1);
  });

  it('doubles the move on a goose, chaining geese', () => {
    // 0 + 5 = 5 (goose) → 10.
    expect(gooseRoll(state(), [2, 3]).pos[0]).toBe(10);
    // 19 + 4 = 23 (goose) → 27 (goose) → 31 (well).
    const s = gooseRoll(state({ pos: [19, 0] }), [2, 2]);
    expect(s.pos[0]).toBe(31);
    expect(s.last?.effects.map((e) => e.kind)).toEqual(['goose', 'goose', 'well']);
  });

  it('applies bridge, ladders, jumps and the skeleton', () => {
    expect(gooseRoll(state({ pos: [3, 0] }), [1, 2]).pos[0]).toBe(12);
    expect(gooseRoll(state({ pos: [10, 0] }), [1, 2]).pos[0]).toBe(37);
    // The top of a ladder takes you down.
    expect(gooseRoll(state({ pos: [53, 0] }), [1, 2]).pos[0]).toBe(39);
    expect(gooseRoll(state({ pos: [40, 0] }), [1, 2]).pos[0]).toBe(33);
    const s = gooseRoll(state({ pos: [55, 0] }), [1, 2]);
    expect(s.pos[0]).toBe(1);
    expect(s.last?.path.at(-1)).toBe(1);
  });

  it('wins only with the exact roll, bouncing back otherwise', () => {
    const win = gooseRoll(state({ pos: [60, 0] }), [1, 2]);
    expect(win.winner).toBe(0);
    expect(goose.result(win)).toEqual({ winners: ['a'] });
    expect(goose.currentPlayer(win)).toBeNull();

    // 60 + 5: 61, 62, 63, then back to 62, 61.
    const bounce = gooseRoll(state({ pos: [60, 0] }), [2, 3]);
    expect(bounce.pos[0]).toBe(61);
    expect(bounce.last?.path).toEqual([61, 62, 63, 62, 61]);
    expect(bounce.winner).toBeNull();
  });

  it('makes a player sit out their turns at the inn and in prison', () => {
    // a stops at the inn (19): b plays twice in a row.
    let s = gooseRoll(state({ pos: [17, 0] }), [1, 1]);
    expect(s.wait[0]).toBe(1);
    expect(s.turn).toBe(1);
    s = gooseRoll(s, [1, 2]);
    expect(s.turn).toBe(1);
    expect(s.last?.skipped).toEqual([0]);
    s = gooseRoll(s, [1, 2]);
    expect(s.turn).toBe(0);

    // Prison: two turns out.
    s = gooseRoll(state({ pos: [50, 0] }), [1, 1]);
    expect(s.wait[0]).toBe(2);
  });

  it('keeps a player in the well until someone else falls in, or for a few turns', () => {
    let s = gooseRoll(state({ pos: [29, 26] }), [1, 1]);
    expect(s.well[0]).toBe(true);
    expect(s.wait[0]).toBe(GOOSE_WELL_TURNS);
    // b falls in too (26 + 5): a is free and plays next.
    s = gooseRoll(s, [2, 3]);
    expect(s.well).toEqual([false, true]);
    expect(s.wait[0]).toBe(0);
    expect(s.turn).toBe(0);
    expect(s.last?.effects[0]).toMatchObject({ kind: 'well', freed: 0 });

    // Alone in the well: out after sitting out GOOSE_WELL_TURNS turns.
    s = gooseRoll(state({ pos: [29, 1] }), [1, 1]);
    for (let i = 0; i <= GOOSE_WELL_TURNS; i++) {
      expect(s.turn).toBe(1);
      s = gooseRoll(s, [1, 1]);
    }
    expect(s.turn).toBe(0);
    expect(s.well[0]).toBe(false);
  });

  it('checks turns and moves', () => {
    const s = state();
    expect(goose.checkMove(s, { type: 'roll' }, 'b').ok).toBe(false);
    expect(goose.checkMove(s, { type: 'move' }, 'a').ok).toBe(false);
    expect(goose.checkMove(s, { type: 'roll' }, 'a').ok).toBe(true);
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(1 / 6);
    expect(goose.applyMove(s, { type: 'roll' }, 'a').pos[0]).toBe(3);
  });
});
