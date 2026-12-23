/*
 * Block Puzzle (Puzzle di blocchi): a single-player game, played only on the
 * device, so it isn't a `TurnBasedGame`. Three pieces at a time are placed
 * anywhere on a square board (they can't be turned); a full row or column
 * (and, on the 9×9 board, a full 3×3 box) is cleared. The game ends when no
 * piece left fits.
 *
 * The board is `size * size` cells, row by row: 1 for a block, 0 for empty.
 * The random source is a seed kept in the state, so a reloaded game deals the
 * same pieces.
 */
import { randomInt, seededStep } from '../random';

/** Boards to choose from: the side of the square. Only the 9×9 one has 3×3 boxes. */
export const BLOCK_PUZZLE_SIZES = [8, 9, 10] as const;
export type BlockPuzzleSize = (typeof BLOCK_PUZZLE_SIZES)[number];
/** The boards as solo levels ('8', '9', '10'), for records and missions. */
export const BLOCK_PUZZLE_LEVELS = ['8', '9', '10'] as const;
export const BLOCK_PUZZLE_DEFAULT_SIZE: BlockPuzzleSize = 9;
/** Side of a box, on the boards that have them. */
export const BLOCK_PUZZLE_BOX = 3;
export const blockPuzzleHasBoxes = (size: number) => size === 9;

/** Pieces offered at a time. */
export const BLOCK_PUZZLE_TRAY = 3;

/** Points for each block placed. */
export const BLOCK_PUZZLE_PLACE_POINTS = 1;
/** Points of a cleared line (or box), times the lines cleared with it. */
export const BLOCK_PUZZLE_LINE_POINTS = 10;
/** Extra points of a cleared line for each earlier move of a streak, up to this many moves. */
export const BLOCK_PUZZLE_STREAK_POINTS = 10;
export const BLOCK_PUZZLE_MAX_STREAK = 10;

/**
 * More points than a move can make: no piece is wider or taller than 5, so it
 * fills at most 5 rows and 5 columns (in fact fewer together) and 4 boxes.
 */
const MAX_MOVE_LINES = 14;
const MAX_MOVE_POINTS =
  9 * BLOCK_PUZZLE_PLACE_POINTS +
  MAX_MOVE_LINES *
    (MAX_MOVE_LINES * BLOCK_PUZZLE_LINE_POINTS + (BLOCK_PUZZLE_MAX_STREAK - 1) * BLOCK_PUZZLE_STREAK_POINTS);
/**
 * Points a second of play can bring at most, to reject made-up results:
 * a move takes a drag or two taps, never less than a third of a second.
 */
export const BLOCK_PUZZLE_MAX_POINTS_PER_SECOND = MAX_MOVE_POINTS * 3;

/** The shapes, as rows of text ('#' a block), with how often they come (bigger = more often). */
const SHAPES: { rows: string[]; weight: number }[] = [
  { rows: ['#'], weight: 2 },
  { rows: ['##'], weight: 3 },
  { rows: ['#', '#'], weight: 3 },
  { rows: ['###'], weight: 3 },
  { rows: ['#', '#', '#'], weight: 3 },
  { rows: ['####'], weight: 2 },
  { rows: ['#', '#', '#', '#'], weight: 2 },
  { rows: ['#####'], weight: 1 },
  { rows: ['#', '#', '#', '#', '#'], weight: 1 },
  // Small corners.
  { rows: ['##', '#.'], weight: 2 },
  { rows: ['##', '.#'], weight: 2 },
  { rows: ['#.', '##'], weight: 2 },
  { rows: ['.#', '##'], weight: 2 },
  // Squares.
  { rows: ['##', '##'], weight: 4 },
  { rows: ['###', '###', '###'], weight: 1 },
  // Rectangles.
  { rows: ['###', '###'], weight: 1 },
  { rows: ['##', '##', '##'], weight: 1 },
  // L of four, in every direction.
  { rows: ['#.', '#.', '##'], weight: 1 },
  { rows: ['.#', '.#', '##'], weight: 1 },
  { rows: ['##', '#.', '#.'], weight: 1 },
  { rows: ['##', '.#', '.#'], weight: 1 },
  { rows: ['###', '#..'], weight: 1 },
  { rows: ['###', '..#'], weight: 1 },
  { rows: ['#..', '###'], weight: 1 },
  { rows: ['..#', '###'], weight: 1 },
  // T.
  { rows: ['###', '.#.'], weight: 1 },
  { rows: ['.#.', '###'], weight: 1 },
  { rows: ['#.', '##', '#.'], weight: 1 },
  { rows: ['.#', '##', '.#'], weight: 1 },
  // S and Z.
  { rows: ['.##', '##.'], weight: 1 },
  { rows: ['##.', '.##'], weight: 1 },
  { rows: ['#.', '##', '.#'], weight: 1 },
  { rows: ['.#', '##', '#.'], weight: 1 },
  // Big corners.
  { rows: ['###', '#..', '#..'], weight: 1 },
  { rows: ['###', '..#', '..#'], weight: 1 },
  { rows: ['#..', '#..', '###'], weight: 1 },
  { rows: ['..#', '..#', '###'], weight: 1 },
];

export interface BlockPuzzlePiece {
  /** Columns and rows of its box. */
  w: number;
  h: number;
  /** Its blocks, as [x, y] in its box. */
  cells: [number, number][];
}

/** Every piece, by its index (the tray keeps indexes). */
export const BLOCK_PUZZLE_PIECES: readonly BlockPuzzlePiece[] = SHAPES.map(({ rows }) => ({
  w: rows[0].length,
  h: rows.length,
  cells: rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' ? [[x, y] as [number, number]] : []))),
}));
const TOTAL_WEIGHT = SHAPES.reduce((n, s) => n + s.weight, 0);

export interface BlockPuzzleState {
  size: BlockPuzzleSize;
  /** `size * size` cells, row by row: 1 a block, 0 empty. */
  cells: number[];
  /** The pieces offered (indexes in BLOCK_PUZZLE_PIECES), null once placed. */
  tray: (number | null)[];
  /** State of the random source: the next pieces depend only on it. */
  seed: number;
  score: number;
  /** Pieces placed. */
  moves: number;
  /** Moves in a row that cleared something, this one included (0 after a move that cleared nothing). */
  streak: number;
  /** Lines and boxes cleared in all. */
  lines: number;
  /** Most lines and boxes cleared by one move. */
  bestClear: number;
  /** No piece left fits: the game is over. */
  over: boolean;
}

/** What a move cleared, to show it. */
export interface BlockPuzzleClear {
  rows: number[];
  cols: number[];
  /** Boxes by index, row by row (0–8 on the 9×9 board). */
  boxes: number[];
  /** Every cell emptied, once. */
  cells: number[];
}

export interface BlockPuzzleMove {
  state: BlockPuzzleState;
  /** The cells the piece took. */
  placed: number[];
  cleared: BlockPuzzleClear;
  /** Points the move made. */
  points: number;
}

/** A random piece, weighted, and the next seed. */
function drawPiece(seed: number): [number, number] {
  const [v, next] = seededStep(seed);
  let n = v * TOTAL_WEIGHT;
  for (let i = 0; i < SHAPES.length; i++) {
    n -= SHAPES[i].weight;
    if (n < 0) return [i, next];
  }
  return [SHAPES.length - 1, next];
}

/** Tries before giving up on a tray where at least one piece fits. */
const DEAL_TRIES = 20;

/** A new tray of pieces; when it can, one where at least one piece fits the board. */
function deal(cells: number[], size: number, seed: number): { tray: number[]; seed: number } {
  let s = seed;
  let tray: number[] = [];
  for (let attempt = 0; attempt < DEAL_TRIES; attempt++) {
    tray = [];
    for (let i = 0; i < BLOCK_PUZZLE_TRAY; i++) {
      const [p, next] = drawPiece(s);
      tray.push(p);
      s = next;
    }
    if (tray.some((p) => canPlaceAnywhere(cells, size, p))) break;
  }
  return { tray, seed: s };
}

/** A new game on an empty board. */
export function blockPuzzleStart(
  size: BlockPuzzleSize = BLOCK_PUZZLE_DEFAULT_SIZE,
  seed: number = randomInt(2 ** 32),
): BlockPuzzleState {
  const cells = Array<number>(size * size).fill(0);
  const { tray, seed: next } = deal(cells, size, seed | 0);
  return { size, cells, tray, seed: next, score: 0, moves: 0, streak: 0, lines: 0, bestClear: 0, over: false };
}

/** The cells a piece would take with its box's top-left corner at column x, row y; null if it doesn't fit. */
function cellsAt(cells: readonly number[], size: number, piece: number, x: number, y: number): number[] | null {
  const p = BLOCK_PUZZLE_PIECES[piece];
  if (!p || x < 0 || y < 0 || x + p.w > size || y + p.h > size) return null;
  const out: number[] = [];
  for (const [dx, dy] of p.cells) {
    const c = (y + dy) * size + x + dx;
    if (cells[c]) return null;
    out.push(c);
  }
  return out;
}

function canPlaceAnywhere(cells: readonly number[], size: number, piece: number) {
  const p = BLOCK_PUZZLE_PIECES[piece];
  for (let y = 0; y + p.h <= size; y++)
    for (let x = 0; x + p.w <= size; x++) if (cellsAt(cells, size, piece, x, y)) return true;
  return false;
}

/** Whether a piece fits with its top-left corner at column x, row y. */
export const blockPuzzleFits = (state: BlockPuzzleState, piece: number, x: number, y: number) =>
  cellsAt(state.cells, state.size, piece, x, y) !== null;

/** Whether a piece fits somewhere on the board. */
export const blockPuzzleCanPlace = (state: BlockPuzzleState, piece: number) =>
  canPlaceAnywhere(state.cells, state.size, piece);

/** The full rows, columns and boxes of a board. */
function fullGroups(cells: readonly number[], size: number): BlockPuzzleClear {
  const rows: number[] = [];
  const cols: number[] = [];
  const boxes: number[] = [];
  const out = new Set<number>();
  for (let r = 0; r < size; r++) {
    const line = Array.from({ length: size }, (_, c) => r * size + c);
    if (line.every((i) => cells[i])) {
      rows.push(r);
      for (const i of line) out.add(i);
    }
  }
  for (let c = 0; c < size; c++) {
    const line = Array.from({ length: size }, (_, r) => r * size + c);
    if (line.every((i) => cells[i])) {
      cols.push(c);
      for (const i of line) out.add(i);
    }
  }
  if (blockPuzzleHasBoxes(size)) {
    const per = size / BLOCK_PUZZLE_BOX;
    for (let b = 0; b < per * per; b++) {
      const x0 = (b % per) * BLOCK_PUZZLE_BOX;
      const y0 = Math.floor(b / per) * BLOCK_PUZZLE_BOX;
      const box: number[] = [];
      for (let dy = 0; dy < BLOCK_PUZZLE_BOX; dy++)
        for (let dx = 0; dx < BLOCK_PUZZLE_BOX; dx++) box.push((y0 + dy) * size + x0 + dx);
      if (box.every((i) => cells[i])) {
        boxes.push(b);
        for (const i of box) out.add(i);
      }
    }
  }
  return { rows, cols, boxes, cells: [...out].sort((a, b) => a - b) };
}

/** Points of a move placing `blocks` blocks and clearing `lines` lines (and boxes), at `streak` moves in a row that clear. */
export function blockPuzzlePoints(blocks: number, lines: number, streak: number) {
  const extra = BLOCK_PUZZLE_STREAK_POINTS * (Math.min(Math.max(streak, 1), BLOCK_PUZZLE_MAX_STREAK) - 1);
  return blocks * BLOCK_PUZZLE_PLACE_POINTS + lines * (lines * BLOCK_PUZZLE_LINE_POINTS + extra);
}

/**
 * Places the piece of tray slot `slot` with its top-left corner at column x,
 * row y; null if it can't go there. Full lines are cleared, a new tray comes
 * once all pieces are placed, and the game ends if none left fits.
 */
export function blockPuzzlePlace(state: BlockPuzzleState, slot: number, x: number, y: number): BlockPuzzleMove | null {
  if (state.over) return null;
  const piece = state.tray[slot];
  if (piece == null) return null;
  const placed = cellsAt(state.cells, state.size, piece, x, y);
  if (!placed) return null;
  const cells = state.cells.slice();
  for (const c of placed) cells[c] = 1;
  const cleared = fullGroups(cells, state.size);
  for (const c of cleared.cells) cells[c] = 0;
  const lines = cleared.rows.length + cleared.cols.length + cleared.boxes.length;
  const streak = lines ? state.streak + 1 : 0;
  const points = blockPuzzlePoints(placed.length, lines, streak);
  let tray = state.tray.map((p, i) => (i === slot ? null : p));
  let seed = state.seed;
  if (tray.every((p) => p === null)) ({ tray, seed } = deal(cells, state.size, seed));
  const over = !tray.some((p) => p !== null && canPlaceAnywhere(cells, state.size, p));
  return {
    state: {
      size: state.size,
      cells,
      tray,
      seed,
      score: state.score + points,
      moves: state.moves + 1,
      streak,
      lines: state.lines + lines,
      bestClear: Math.max(state.bestClear, lines),
      over,
    },
    placed,
    cleared,
    points,
  };
}

/** The state, if it's one a game can be in (e.g. read back from the device); null otherwise. */
export function blockPuzzleCheck(raw: unknown): BlockPuzzleState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const s = raw as Partial<BlockPuzzleState>;
  if (!BLOCK_PUZZLE_SIZES.includes(s.size as BlockPuzzleSize)) return null;
  const size = s.size as BlockPuzzleSize;
  if (!Array.isArray(s.cells) || s.cells.length !== size * size || !s.cells.every((v) => v === 0 || v === 1))
    return null;
  const isPiece = (p: unknown) =>
    p === null || (Number.isInteger(p) && (p as number) >= 0 && (p as number) < SHAPES.length);
  if (!Array.isArray(s.tray) || s.tray.length !== BLOCK_PUZZLE_TRAY || !s.tray.every(isPiece)) return null;
  if (s.tray.every((p) => p === null)) return null;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  if (![s.score, s.moves, s.streak, s.lines, s.bestClear].every(count) || !Number.isInteger(s.seed)) return null;
  if (typeof s.over !== 'boolean') return null;
  return {
    size,
    cells: s.cells,
    tray: s.tray,
    seed: s.seed!,
    score: s.score!,
    moves: s.moves!,
    streak: s.streak!,
    lines: s.lines!,
    bestClear: s.bestClear!,
    over: s.over,
  };
}
