import { describe, expect, it } from 'vitest';
import {
  FIFTEEN_MIN_DISTANCE,
  FIFTEEN_SOLVED,
  fifteenCellFor,
  fifteenCheck,
  fifteenDistance,
  fifteenMove,
  fifteenSolvable,
  fifteenStart,
  type FifteenState,
} from './fifteen';

/** A state from rows like '1 2 3 4' (0 = the gap). */
const grid = (...rows: string[]): FifteenState => ({
  tiles: rows.flatMap((r) => r.split(' ').map(Number)),
  moves: 0,
  solved: false,
});
const rows = (tiles: number[]) => [0, 1, 2, 3].map((r) => tiles.slice(r * 4, r * 4 + 4).join(' '));

/** A seeded random source, to repeat the shuffles. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s / 2 ** 32;
  };
}

/** A grid reached from the solved one by `steps` random moves. */
function walk(steps: number, rng: () => number) {
  let state: FifteenState = { tiles: FIFTEEN_SOLVED.slice(), moves: 0, solved: true };
  for (let i = 0; i < steps; i++) {
    const dirs = (['up', 'down', 'left', 'right'] as const)
      .map((d) => fifteenCellFor(state.tiles, d))
      .filter((c) => c !== null);
    const cell = dirs[Math.floor(rng() * dirs.length)];
    state = fifteenMove({ ...state, solved: false }, cell)!.state;
  }
  return state.tiles;
}

describe('Gioco del 15', () => {
  it('knows the solvable grids', () => {
    expect(fifteenSolvable(FIFTEEN_SOLVED)).toBe(true);
    // 14 and 15 swapped: the famous unsolvable one.
    expect(fifteenSolvable(grid('1 2 3 4', '5 6 7 8', '9 10 11 12', '13 15 14 0').tiles)).toBe(false);
    // Anything reached by moving tiles is solvable.
    const rng = seeded(7);
    for (let i = 0; i < 200; i++) expect(fifteenSolvable(walk(1 + Math.floor(rng() * 80), rng))).toBe(true);
  });

  it('shuffles only solvable grids, never close to solved', () => {
    for (let seed = 1; seed <= 500; seed++) {
      const { tiles, moves, solved } = fifteenStart(seeded(seed));
      expect([...tiles].sort((a, b) => a - b)).toEqual(FIFTEEN_SOLVED.slice().sort((a, b) => a - b));
      expect(fifteenSolvable(tiles)).toBe(true);
      expect(fifteenDistance(tiles)).toBeGreaterThanOrEqual(FIFTEEN_MIN_DISTANCE);
      expect(moves).toBe(0);
      expect(solved).toBe(false);
    }
  });

  it('slides a tile next to the gap', () => {
    const s = grid('1 2 3 4', '5 6 7 8', '9 10 11 12', '13 14 0 15');
    const res = fifteenMove(s, 15)!;
    expect(rows(res.state.tiles)).toEqual(['1 2 3 4', '5 6 7 8', '9 10 11 12', '13 14 15 0']);
    expect(res.slid).toEqual([{ from: 15, to: 14 }]);
    expect(res.state).toMatchObject({ moves: 1, solved: true });
    // Solved: nothing moves any more.
    expect(fifteenMove(res.state, 14)).toBeNull();
  });

  it('pushes the tiles between the gap and the one played', () => {
    const s = grid('0 1 2 3', '4 5 6 7', '8 9 10 11', '12 13 14 15');
    const row = fifteenMove(s, 3)!;
    expect(rows(row.state.tiles)[0]).toBe('1 2 3 0');
    expect(row.slid).toEqual([
      { from: 1, to: 0 },
      { from: 2, to: 1 },
      { from: 3, to: 2 },
    ]);
    expect(row.state.moves).toBe(3);
    const col = fifteenMove(s, 8)!;
    expect(rows(col.state.tiles)).toEqual(['4 1 2 3', '8 5 6 7', '0 9 10 11', '12 13 14 15']);
    expect(col.state.moves).toBe(2);
  });

  it("doesn't move tiles off the gap's row and column", () => {
    const s = grid('1 2 3 4', '5 0 6 8', '9 10 7 12', '13 14 11 15');
    expect(fifteenMove(s, 0)).toBeNull();
    expect(fifteenMove(s, 15)).toBeNull();
    expect(fifteenMove(s, 5)).toBeNull();
    expect(fifteenMove(s, 16)).toBeNull();
  });

  it('turns swipes and arrows into the tile next to the gap', () => {
    const { tiles } = grid('1 2 3 4', '5 0 6 8', '9 10 7 12', '13 14 11 15');
    expect(fifteenCellFor(tiles, 'up')).toBe(9);
    expect(fifteenCellFor(tiles, 'down')).toBe(1);
    expect(fifteenCellFor(tiles, 'left')).toBe(6);
    expect(fifteenCellFor(tiles, 'right')).toBe(4);
    const corner = grid('0 1 2 3', '4 5 6 7', '8 9 10 11', '12 13 14 15').tiles;
    expect(fifteenCellFor(corner, 'down')).toBeNull();
    expect(fifteenCellFor(corner, 'right')).toBeNull();
  });

  it('reads back only grids a game can be in', () => {
    const s = fifteenStart(seeded(3));
    expect(fifteenCheck(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(fifteenCheck({ ...s, moves: -1 })).toBeNull();
    expect(fifteenCheck({ ...s, tiles: s.tiles.slice(1) })).toBeNull();
    expect(fifteenCheck({ ...s, tiles: s.tiles.map((v) => (v === 1 ? 2 : v)) })).toBeNull();
    expect(fifteenCheck(grid('1 2 3 4', '5 6 7 8', '9 10 11 12', '13 15 14 0'))).toBeNull();
    expect(fifteenCheck(null)).toBeNull();
  });
});
