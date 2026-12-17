/*
 * 2048: a single-player game, played only on the device (like Snake and
 * Sudoku), so it isn't a `TurnBasedGame`. Tiles slide on a 4×4 grid and two
 * equal tiles merge into their sum; after every move a 2 (or, more rarely, a
 * 4) appears in an empty cell.
 *
 * The random source is a seed kept in the state, so a move undone and played
 * again brings the same new tile: undoing can't re-roll the luck.
 *
 * The grid is 16 numbers, row by row: a tile's value, or 0 for an empty cell.
 */

export const G2048_SIZE = 4;
export const G2048_CELLS = G2048_SIZE * G2048_SIZE;
/** The tile that wins the game (it can go on after it). */
export const G2048_GOAL = 2048;
/** The biggest tile a 4×4 grid can hold (every cell full, from 4 up, with a new 4). */
export const G2048_MAX_TILE = 131072;

export type G2048Dir = 'up' | 'down' | 'left' | 'right';
export const G2048_DIRS: readonly G2048Dir[] = ['up', 'down', 'left', 'right'];

export interface G2048State {
  cells: number[];
  /** Sum of the tiles made by merging, as in the original game. */
  score: number;
  /** Moves played. */
  moves: number;
  /** The goal tile was made (the game goes on). */
  won: boolean;
  /** No move is left: the game is over. */
  over: boolean;
  /** State of the random source: the next new tile depends only on it. */
  seed: number;
}

/** How a move changed the grid, to animate it. */
export interface G2048Step {
  /** Every tile that was on the grid before the move, from its cell to where it ends. */
  slides: { from: number; to: number }[];
  /** Cells where two tiles merged. */
  merged: number[];
  /** The cell of the new tile. */
  spawned: number | null;
}

/** mulberry32: a small, good enough random source that fits in a number. */
function next(seed: number): [number, number] {
  const s = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

/** A new tile in a random empty cell: a 2, or a 4 one time in ten. */
function spawn(cells: number[], seed: number): { cells: number[]; seed: number; at: number | null } {
  const empty = cells.flatMap((v, i) => (v ? [] : [i]));
  if (!empty.length) return { cells, seed, at: null };
  const [a, s1] = next(seed);
  const [b, s2] = next(s1);
  const at = empty[Math.floor(a * empty.length)];
  const out = cells.slice();
  out[at] = b < 0.9 ? 2 : 4;
  return { cells: out, seed: s2, at };
}

/** A new game: two tiles on an empty grid. */
export function g2048Start(seed: number = Math.floor(Math.random() * 2 ** 32)): G2048State {
  let cells = Array<number>(G2048_CELLS).fill(0);
  let s = seed | 0;
  for (let i = 0; i < 2; i++) ({ cells, seed: s } = spawn(cells, s));
  return { cells, score: 0, moves: 0, won: false, over: false, seed: s };
}

/** The cells of each line in the direction of the move, the first one being where tiles go. */
function lines(dir: G2048Dir): number[][] {
  const n = G2048_SIZE;
  return Array.from({ length: n }, (_, a) =>
    Array.from({ length: n }, (_, b) => {
      switch (dir) {
        case 'left':
          return a * n + b;
        case 'right':
          return a * n + (n - 1 - b);
        case 'up':
          return b * n + a;
        case 'down':
          return (n - 1 - b) * n + a;
      }
    }),
  );
}

/** Slides every tile towards `dir`, without the new tile; null if nothing moves. */
function slide(cells: number[], dir: G2048Dir) {
  const out = Array<number>(G2048_CELLS).fill(0);
  const slides: G2048Step['slides'] = [];
  const merged: number[] = [];
  let gained = 0;
  for (const line of lines(dir)) {
    let pos = 0;
    // The last tile placed in this line, if it can still take a merge.
    let open = false;
    for (const from of line) {
      const v = cells[from];
      if (!v) continue;
      const prev = line[pos - 1];
      if (open && out[prev] === v) {
        out[prev] = v * 2;
        gained += v * 2;
        merged.push(prev);
        slides.push({ from, to: prev });
        open = false;
      } else {
        out[line[pos]] = v;
        slides.push({ from, to: line[pos] });
        pos++;
        open = true;
      }
    }
  }
  const changed = slides.some((s) => s.from !== s.to);
  return changed ? { cells: out, slides, merged, gained } : null;
}

/** Can any move change the grid? */
export function g2048CanMove(cells: number[]) {
  return G2048_DIRS.some((d) => slide(cells, d) !== null);
}

/** The biggest tile on the grid: the score of a game for the missions. */
export const g2048MaxTile = (cells: number[]) => Math.max(0, ...cells);

/** Plays a move: null if it moves no tile (or the game is over). */
export function g2048Move(state: G2048State, dir: G2048Dir): { state: G2048State; step: G2048Step } | null {
  if (state.over) return null;
  const moved = slide(state.cells, dir);
  if (!moved) return null;
  const { cells, seed, at } = spawn(moved.cells, state.seed);
  const next: G2048State = {
    cells,
    score: state.score + moved.gained,
    moves: state.moves + 1,
    won: state.won || cells.some((v) => v >= G2048_GOAL),
    over: !g2048CanMove(cells),
    seed,
  };
  return { state: next, step: { slides: moved.slides, merged: moved.merged, spawned: at } };
}

const isTile = (v: unknown) =>
  v === 0 ||
  (Number.isInteger(v) &&
    (v as number) >= 2 &&
    (v as number) <= G2048_MAX_TILE &&
    ((v as number) & ((v as number) - 1)) === 0);

/** The state, if it's one a game can be in (e.g. read back from the device); null otherwise. */
export function g2048Check(raw: unknown): G2048State | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Partial<G2048State>;
  if (!Array.isArray(s.cells) || s.cells.length !== G2048_CELLS || !s.cells.every(isTile)) return null;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  if (!count(s.score) || !count(s.moves) || !Number.isInteger(s.seed)) return null;
  if (typeof s.won !== 'boolean' || typeof s.over !== 'boolean') return null;
  return { cells: s.cells, score: s.score!, moves: s.moves!, won: s.won, over: s.over, seed: s.seed! };
}
