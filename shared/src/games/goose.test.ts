import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GOOSE_BOARDS,
  GOOSE_FLOOR,
  GOOSE_GOAL,
  GOOSE_SQUARES,
  GOOSE_WELL_TURNS,
  type GooseBoardId,
} from './goose-boards';
import { goose, gooseDiceCount, gooseRoll, type GooseState, type GooseStatus } from './goose';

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

/** A game on `board`, with some players' status changed. */
const on = (board: GooseBoardId, pos: number[], status: Partial<GooseStatus>[] = []): GooseState => {
  const s = goose.setup(
    pos.map((_, i) => `p${i}`),
    { board },
  );
  return { ...s, pos, status: s.status!.map((x, i) => ({ ...x, ...status[i] })) };
};

describe('the other goose boards', () => {
  it('keeps playing the games saved before there were boards', () => {
    const { board: _, ...old } = state();
    expect(gooseRoll(old, [2, 3]).pos[0]).toBe(10);
  });

  it('falls back to the classic board', () => {
    expect(goose.setup(['a', 'b'], { board: 'nope' }).board).toBe('classic');
    expect(goose.setup(['a', 'b']).status).toBeUndefined();
  });

  it('sends every jump to a plain square, wormholes to their other end', () => {
    for (const { squares } of Object.values(GOOSE_BOARDS)) {
      for (const [at, sq] of Object.entries(squares)) {
        if (!('to' in sq) || sq.kind === 'ladder') continue;
        if (sq.kind === 'wormhole') expect(squares[sq.to]).toEqual({ kind: 'wormhole', to: Number(at) });
        else expect(squares[sq.to]).toBeUndefined();
      }
    }
  });

  it('links each room of the castle to the one right above or below', () => {
    const room = (n: number) => {
      const floor = Math.floor(n / GOOSE_FLOOR);
      const i = n % GOOSE_FLOOR;
      return { floor, col: floor % 2 ? GOOSE_FLOOR - 1 - i : i };
    };
    for (const [at, sq] of Object.entries(GOOSE_BOARDS.castle.squares)) {
      if (!('to' in sq)) continue;
      const [a, b] = [room(Number(at)), room(sq.to)];
      expect(b.col).toBe(a.col);
      expect(b.floor - a.floor).toBe(sq.kind === 'passage' ? 1 : -1);
    }
  });

  it('migration: ice holds until an even total, three rolls at most', () => {
    let s = gooseRoll(on('migration', [0, 30]), [1, 2]);
    expect(s.status![0].trap).toEqual({ kind: 'ice', tries: 0 });
    s = { ...s, turn: 0 };
    const even = gooseRoll(s, [3, 1]);
    expect(even.pos[0]).toBe(7);
    expect(even.status![0].trap).toBeNull();
    for (let i = 0; i < 2; i++) {
      s = gooseRoll(s, [1, 2]);
      expect(s.pos[0]).toBe(3);
      expect(s.last!.path).toEqual([]);
      s = { ...s, turn: 0 };
    }
    expect(gooseRoll(s, [1, 2]).pos[0]).toBe(6);
  });

  it('migration: fog leaves one die, the nest protects, the slipstream catches up', () => {
    const fog = gooseRoll(on('migration', [14, 0]), [1, 2]);
    expect(fog.status![0].next).toBe('fog');
    expect(gooseDiceCount({ ...fog, turn: 0 })).toBe(1);
    expect(gooseRoll({ ...fog, turn: 0 }, [2]).pos[0]).toBe(19);

    const safe = gooseRoll(on('migration', [14, 0], [{ shield: true }]), [1, 2]);
    expect(safe.status![0]).toMatchObject({ next: null, shield: false });
    expect(safe.last!.effects[0]).toMatchObject({ kind: 'fog', blocked: true });

    // It reaches the other goose, then they fly on together.
    const s = gooseRoll(on('migration', [15, 33]), [1, 2]);
    expect(s.pos).toEqual([35, 35]);
    expect(s.last!.before).toEqual([15, 33]);
    expect(s.last!.effects.map((e) => e.kind)).toEqual(['slipstream', 'formation']);
  });

  it('pirates: boarding, cannon and kraken move the others', () => {
    expect(gooseRoll(on('pirates', [12, 20]), [1, 2]).pos).toEqual([20, 15]);
    // Nobody ahead: nothing happens.
    expect(gooseRoll(on('pirates', [12, 3]), [1, 2]).pos).toEqual([15, 3]);
    expect(gooseRoll(on('pirates', [20, 3, 40]), [1, 3]).pos).toEqual([24, 3, 35]);
    expect(gooseRoll(on('pirates', [33, 38, 41]), [1, 2]).pos).toEqual([32, 34, 41]);
  });

  it('pirates: the map opens the goal, mutiny walks back to the start at most', () => {
    expect(gooseRoll(on('pirates', [61, 0], [{ map: true }]), [3, 4]).winner).toBe(0);
    expect(gooseRoll(on('pirates', [61, 0]), [1, 2]).winner).toBeNull();
    expect(gooseRoll(on('pirates', [25, 0], [{ next: 'mutiny' }]), [1, 1]).pos[0]).toBe(23);
    expect(gooseRoll(on('pirates', [3, 0], [{ next: 'mutiny' }]), [3, 4]).pos[0]).toBe(0);
  });

  it('pirates: who is dragged off the desert island is free', () => {
    let s = gooseRoll(on('pirates', [28, 30]), [1, 2]);
    expect(s.wait[0]).toBe(2);
    s = { ...on('pirates', [31, 12]), wait: [2, 0], well: [true, false], turn: 1 };
    s = gooseRoll(s, [1, 2]);
    expect(s.pos).toEqual([15, 31]);
    expect(s.wait[0]).toBe(0);
    expect(s.turn).toBe(0);
  });

  it('pirates: the parrot rolls again, three rolls at most', () => {
    let s = gooseRoll(on('pirates', [3, 0]), [1, 2]);
    expect(s).toMatchObject({ turn: 0, again: 1 });
    s = gooseRoll({ ...s, pos: [18, 0], again: 2 }, [1, 2]);
    expect(s).toMatchObject({ turn: 1, again: 0 });
  });

  it('space: the next roll changes', () => {
    expect(gooseDiceCount(on('space', [0, 0], [{ next: 'booster' }]))).toBe(3);
    expect(gooseRoll(on('space', [0, 0], [{ next: 'booster' }]), [1, 2, 4]).pos[0]).toBe(7);
    const star = gooseRoll(on('space', [0, 0], [{ next: 'star' }]), [1, 2, 3, 4]);
    expect(star.pos[0]).toBe(7);
    expect(star.last!.dice).toEqual([3, 4]);
    const drift = gooseRoll(on('space', [0, 0], [{ next: 'gravity' }]), [6, 1]);
    expect(drift.pos[0]).toBe(5);
    expect(drift.last!.total).toBe(5);
  });

  it('space: a double rolls again once, black hole, asteroids and alien send back', () => {
    const s = gooseRoll(on('space', [0, 0]), [1, 1]);
    expect(s).toMatchObject({ turn: 0, again: 1 });
    expect(gooseRoll(s, [2, 2]).turn).toBe(1);
    expect(gooseRoll(on('space', [55, 20, 7]), [1, 2]).pos[0]).toBe(7);
    expect(gooseRoll(on('space', [16, 0]), [1, 2], () => 4).pos[0]).toBe(15);
    expect(gooseRoll(on('space', [33, 0]), [1, 2]).pos[0]).toBe(33);
  });

  it('castle: the web wants a double, the potion doubles, the mirror swaps', () => {
    const s = on('castle', [27, 0], [{ trap: { kind: 'web', tries: 0 } }]);
    expect(gooseRoll(s, [1, 3]).pos[0]).toBe(27);
    expect(gooseRoll(s, [2, 2]).pos[0]).toBe(31);
    expect(gooseRoll(on('castle', [20, 0], [{ next: 'potion' }]), [1, 2]).pos[0]).toBe(26);
    expect(gooseRoll(on('castle', [32, 38, 5]), [1, 2]).pos).toEqual([38, 35, 5]);
  });

  it('castle: the ghost goes down each round and scares who it meets', () => {
    let s: GooseState = { ...on('castle', [2, 28]), ghost: 30, turn: 1 };
    s = gooseRoll(s, [1, 1]);
    // From 30 to 27: nobody there, as the second player moved up to 30.
    expect(s.ghost).toBe(27);
    // It was on 30: scared on arrival.
    expect(s.wait[1]).toBe(1);
    s = gooseRoll({ ...on('castle', [2, 24]), ghost: 30, turn: 1 }, [1, 3]);
    expect(s.last!.scared).toEqual([1]);
    s = gooseRoll({ ...on('castle', [2, 24], [{}, { shield: true }]), ghost: 30, turn: 1 }, [1, 3]);
    expect(s.last!.scared).toBeUndefined();
    expect(s.status![1].shield).toBe(false);
    // At the bottom, it starts again from the tower.
    expect(gooseRoll({ ...on('castle', [2, 24]), ghost: 0, turn: 1 }, [1, 1]).ghost).toBe(62);
  });
});
