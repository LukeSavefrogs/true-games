import type { Rng } from './snake';

/*
 * Gioco del 15: a single-player sliding puzzle, played only on the device
 * (like 2048), so it isn't a `TurnBasedGame`. Fifteen numbered tiles and one
 * gap on a 4×4 grid: a tile next to the gap slides into it, and the puzzle is
 * solved when the tiles read 1 to 15, row by row, with the gap at the end.
 *
 * Only half of the orders of the tiles can be solved, so a shuffle picks a
 * random order and, if it's one of the other half, swaps two tiles: that
 * flips it into a solvable one (see fifteenSolvable).
 *
 * The grid is 16 numbers, row by row: a tile's number, or 0 for the gap.
 */

export const FIFTEEN_SIZE = 4;
export const FIFTEEN_CELLS = FIFTEEN_SIZE * FIFTEEN_SIZE;
/**
 * A shuffle is at least this far from solved (the sum of every tile's
 * distance from its place), so no game is won in fewer moves. Random orders
 * are about 37 away on average: almost no shuffle is thrown away.
 */
export const FIFTEEN_MIN_DISTANCE = 20;

export type FifteenDir = 'up' | 'down' | 'left' | 'right';

export interface FifteenState {
  tiles: number[];
  /** Tiles moved: sliding three tiles at once counts three moves. */
  moves: number;
  solved: boolean;
}

/** The solved grid: 1 to 15, then the gap. */
export const FIFTEEN_SOLVED: readonly number[] = Array.from(
  { length: FIFTEEN_CELLS },
  (_, i) => (i + 1) % FIFTEEN_CELLS,
);

export const fifteenIsSolved = (tiles: readonly number[]) => tiles.every((v, i) => v === FIFTEEN_SOLVED[i]);

/** The cell where `value` belongs (the gap's is the last one). */
const home = (value: number) => (value === 0 ? FIFTEEN_CELLS - 1 : value - 1);

/** How far the tiles are from their places, in cells: a solve takes at least this many moves. */
export function fifteenDistance(tiles: readonly number[]) {
  let d = 0;
  tiles.forEach((v, i) => {
    if (!v) return;
    const h = home(v);
    d +=
      Math.abs(Math.floor(i / FIFTEEN_SIZE) - Math.floor(h / FIFTEEN_SIZE)) +
      Math.abs((i % FIFTEEN_SIZE) - (h % FIFTEEN_SIZE));
  });
  return d;
}

/**
 * Can the tiles be put in order? On a 4 wide grid, a move keeps the parity of
 * the inversions (pairs of tiles in the wrong order) plus the gap's row from
 * the bottom; the solved grid has it odd (0 inversions, gap on row 1), so a
 * grid can be solved exactly when it's odd too.
 */
export function fifteenSolvable(tiles: readonly number[]) {
  const nums = tiles.filter((v) => v !== 0);
  let inversions = 0;
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] > nums[j]) inversions++;
  const gapRowFromBottom = FIFTEEN_SIZE - Math.floor(tiles.indexOf(0) / FIFTEEN_SIZE);
  return (inversions + gapRowFromBottom) % 2 === 1;
}

/** A new game: a random grid that can always be solved, never too close to solved. */
export function fifteenStart(rng: Rng = Math.random): FifteenState {
  for (;;) {
    const tiles = FIFTEEN_SOLVED.slice();
    // Fisher–Yates.
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
    if (!fifteenSolvable(tiles)) {
      // Swapping two tiles (not the gap) changes the inversions by an odd number.
      const [a, b] = tiles.flatMap((v, i) => (v ? [i] : [])).slice(0, 2);
      [tiles[a], tiles[b]] = [tiles[b], tiles[a]];
    }
    if (fifteenDistance(tiles) >= FIFTEEN_MIN_DISTANCE) return { tiles, moves: 0, solved: false };
  }
}

/** Every tile that slid, from its cell to the next one. */
export type FifteenSlide = { from: number; to: number }[];

/**
 * Plays the tile at `cell`: if it's in the gap's row or column, it slides
 * into the gap, pushing the tiles between them along. Null if it can't move
 * (or the puzzle is already solved).
 */
export function fifteenMove(state: FifteenState, cell: number): { state: FifteenState; slid: FifteenSlide } | null {
  if (state.solved || !Number.isInteger(cell) || cell < 0 || cell >= FIFTEEN_CELLS) return null;
  const gap = state.tiles.indexOf(0);
  if (cell === gap) return null;
  const sameRow = Math.floor(cell / FIFTEEN_SIZE) === Math.floor(gap / FIFTEEN_SIZE);
  const sameCol = cell % FIFTEEN_SIZE === gap % FIFTEEN_SIZE;
  if (!sameRow && !sameCol) return null;
  // From the gap towards the tile played, each tile moves one cell back.
  const step = (sameRow ? 1 : FIFTEEN_SIZE) * (cell > gap ? 1 : -1);
  const tiles = state.tiles.slice();
  const slid: FifteenSlide = [];
  for (let at = gap; at !== cell; at += step) {
    tiles[at] = tiles[at + step];
    slid.push({ from: at + step, to: at });
  }
  tiles[cell] = 0;
  return { state: { tiles, moves: state.moves + slid.length, solved: fifteenIsSolved(tiles) }, slid };
}

/** The tile that a swipe or an arrow key moves: the one next to the gap, on the side it comes from. */
export function fifteenCellFor(tiles: readonly number[], dir: FifteenDir): number | null {
  const gap = tiles.indexOf(0);
  const row = Math.floor(gap / FIFTEEN_SIZE);
  const col = gap % FIFTEEN_SIZE;
  switch (dir) {
    case 'up':
      return row < FIFTEEN_SIZE - 1 ? gap + FIFTEEN_SIZE : null;
    case 'down':
      return row > 0 ? gap - FIFTEEN_SIZE : null;
    case 'left':
      return col < FIFTEEN_SIZE - 1 ? gap + 1 : null;
    case 'right':
      return col > 0 ? gap - 1 : null;
  }
}

/** The state, if it's one a game can be in (e.g. read back from the device); null otherwise. */
export function fifteenCheck(raw: unknown): FifteenState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Partial<FifteenState>;
  if (!Array.isArray(s.tiles) || s.tiles.length !== FIFTEEN_CELLS) return null;
  if ([...s.tiles].sort((a, b) => a - b).some((v, i) => v !== i) || !fifteenSolvable(s.tiles)) return null;
  if (!Number.isInteger(s.moves) || s.moves! < 0) return null;
  return { tiles: s.tiles, moves: s.moves!, solved: fifteenIsSolved(s.tiles) };
}
