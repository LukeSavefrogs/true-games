/*
 * Block Rain (Pioggia di blocchi): a single-player falling-blocks game, played only on the device.
 * Like Snake it isn't a `TurnBasedGame`: these pure rules run in the
 * client (which owns the clock), and tests cover them.
 */
import { seededStep } from '../random';

/** Columns of the well, and its rows on screen. */
export const BLOCKS_COLS = 10;
export const BLOCKS_ROWS = 20;
/** Rows above the screen, where new pieces appear. */
export const BLOCKS_HIDDEN = 2;
const TOTAL_ROWS = BLOCKS_ROWS + BLOCKS_HIDDEN;

/** The seven pieces of four squares, by the letter they look like. */
export const BLOCKS_KINDS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;
export type BlocksKind = (typeof BLOCKS_KINDS)[number];

/** Difficulty: the level a game starts from. */
export const BLOCKS_LEVELS = ['easy', 'medium', 'hard'] as const;
export type BlocksLevel = (typeof BLOCKS_LEVELS)[number];
export const BLOCKS_START_LEVEL: Record<BlocksLevel, number> = { easy: 1, medium: 5, hard: 10 };

/** Lines to clear to go up a level. */
export const BLOCKS_LINES_PER_LEVEL = 10;
/** Highest level: the speed stops growing well before it. */
export const BLOCKS_MAX_LEVEL = 30;

/** Points for clearing 1, 2, 3 or 4 lines at once, times the level. */
export const BLOCKS_LINE_POINTS = [0, 100, 300, 500, 800] as const;
/** Points per row of a soft drop, and of a hard drop. */
export const BLOCKS_SOFT_POINTS = 1;
export const BLOCKS_HARD_POINTS = 2;

/** Pieces shown in advance. */
export const BLOCKS_PREVIEW = 1;

/** Squares of each piece, as [x, y] in its box (size 4 for I and O, 3 for the others). */
const SHAPES: Record<BlocksKind, { size: number; cells: [number, number][] }> = {
  I: {
    size: 4,
    cells: [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
  },
  O: {
    size: 4,
    cells: [
      [1, 0],
      [2, 0],
      [1, 1],
      [2, 1],
    ],
  },
  T: {
    size: 3,
    cells: [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
  S: {
    size: 3,
    cells: [
      [1, 0],
      [2, 0],
      [0, 1],
      [1, 1],
    ],
  },
  Z: {
    size: 3,
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
    ],
  },
  J: {
    size: 3,
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
  L: {
    size: 3,
    cells: [
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
};

/** Squares of a piece turned `rot` quarter turns clockwise, in its box. */
export function blocksShape(kind: BlocksKind, rot: number): [number, number][] {
  const { size, cells } = SHAPES[kind];
  if (kind === 'O') return cells;
  let out = cells;
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) out = out.map(([x, y]) => [size - 1 - y, x]);
  return out;
}

/**
 * Shifts tried, in order, when a turn bumps into a wall or a block: the
 * piece moves aside (or up) by as little as possible to fit.
 */
const KICKS: [number, number][] = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, -1],
  [-2, 0],
  [2, 0],
  [-1, -1],
  [1, -1],
];

export interface BlocksPiece {
  kind: BlocksKind;
  /** Quarter turns clockwise, 0–3. */
  rot: number;
  /** Top-left corner of its box in the well (rows count the hidden ones). */
  x: number;
  y: number;
}

export interface BlocksState {
  /** Rows from the top (hidden ones first) of columns: 0 empty, else 1 + the index of the piece's kind. */
  board: number[][];
  piece: BlocksPiece;
  /** Pieces coming next, in order (the first is shown). */
  queue: BlocksKind[];
  /** The piece kept aside, or null for none yet. */
  hold: BlocksKind | null;
  /** The falling piece already came from a swap: no other one until it locks. */
  swapped: boolean;
  /** Seed of the random source (see seededStep), so a game can be replayed. */
  seed: number;
  start: BlocksLevel;
  score: number;
  lines: number;
  level: number;
  /** Pieces locked so far. */
  pieces: number;
  /** Most lines cleared by one piece, in this game. */
  bestClear: number;
  over: boolean;
}

const emptyRow = () => Array<number>(BLOCKS_COLS).fill(0);

/** One shuffled set of the seven pieces, and the next seed. */
function newBag(seed: number): [BlocksKind[], number] {
  const bag: BlocksKind[] = [...BLOCKS_KINDS];
  let s = seed;
  for (let i = bag.length - 1; i > 0; i--) {
    const [v, next] = seededStep(s);
    s = next;
    const j = Math.floor(v * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return [bag, s];
}

/** A piece just appeared at the top, its lowest row on the first one on screen. */
const spawn = (kind: BlocksKind): BlocksPiece => ({ kind, rot: 0, x: 3, y: BLOCKS_HIDDEN - 1 });

/** Whether a piece fits: inside the well and on empty cells. */
export function blocksFits(board: number[][], p: BlocksPiece) {
  return blocksShape(p.kind, p.rot).every(([cx, cy]) => {
    const x = p.x + cx;
    const y = p.y + cy;
    return x >= 0 && x < BLOCKS_COLS && y >= 0 && y < TOTAL_ROWS && board[y][x] === 0;
  });
}

/** Takes the next piece of the queue, refilling it a bag at a time. */
function draw(queue: BlocksKind[], seed: number): { kind: BlocksKind; queue: BlocksKind[]; seed: number } {
  let q = queue;
  let s = seed;
  while (q.length <= BLOCKS_PREVIEW) {
    const [bag, next] = newBag(s);
    q = [...q, ...bag];
    s = next;
  }
  return { kind: q[0], queue: q.slice(1), seed: s };
}

/** A new game, from the level of `start`. */
export function blocksSetup(start: BlocksLevel, seed: number): BlocksState {
  const { kind, queue, seed: next } = draw([], seed >>> 0);
  return {
    board: Array.from({ length: TOTAL_ROWS }, emptyRow),
    piece: spawn(kind),
    queue,
    hold: null,
    swapped: false,
    seed: next,
    start,
    score: 0,
    lines: 0,
    level: BLOCKS_START_LEVEL[start],
    pieces: 0,
    bestClear: 0,
    over: false,
  };
}

/** Milliseconds for a piece to fall one row at `level`. */
export function blocksStepMs(level: number) {
  return Math.max(50, Math.round(800 * 0.85 ** (Math.min(level, BLOCKS_MAX_LEVEL) - 1)));
}

const moved = (s: BlocksState, piece: BlocksPiece): BlocksState | null =>
  !s.over && blocksFits(s.board, piece) ? { ...s, piece } : null;

/** Moves the piece one column left (-1) or right (1); null if it can't. */
export const blocksShift = (s: BlocksState, dx: -1 | 1) => moved(s, { ...s.piece, x: s.piece.x + dx });

/** Turns the piece clockwise (1) or back (-1), shifting it a little if needed; null if it can't. */
export function blocksRotate(s: BlocksState, dir: -1 | 1): BlocksState | null {
  if (s.over || s.piece.kind === 'O') return null;
  const rot = (s.piece.rot + dir + 4) % 4;
  for (const [dx, dy] of KICKS) {
    const next = moved(s, { ...s.piece, rot, x: s.piece.x + dx, y: s.piece.y + dy });
    if (next) return next;
  }
  return null;
}

/** Drops the piece one row (with `points` for the player); null if it's resting on something. */
export function blocksFall(s: BlocksState, points = 0): BlocksState | null {
  const next = moved(s, { ...s.piece, y: s.piece.y + 1 });
  return next && { ...next, score: next.score + points };
}

/**
 * Keeps the falling piece aside and brings back the one kept (or the next
 * one) from the top; null if it was already done with this piece, or if the
 * other one has no room to enter.
 */
export function blocksHold(s: BlocksState): BlocksState | null {
  if (s.over || s.swapped) return null;
  const { kind, queue, seed } = s.hold ? { kind: s.hold, queue: s.queue, seed: s.seed } : draw(s.queue, s.seed);
  const next = moved(s, spawn(kind));
  return next && { ...next, queue, seed, hold: s.piece.kind, swapped: true };
}

/** Lowest row the piece can fall to, where it would rest (the ghost on screen). */
export function blocksLanding(s: BlocksState): number {
  let y = s.piece.y;
  while (blocksFits(s.board, { ...s.piece, y: y + 1 })) y++;
  return y;
}

/** What locking a piece did: the full rows cleared (indexes before clearing). */
export interface BlocksLock {
  state: BlocksState;
  cleared: number[];
}

/**
 * Fixes the piece where it is, clears full rows, scores them and brings the
 * next piece. The game ends if the piece stayed all above the screen or the
 * next one has no room.
 */
export function blocksLock(s: BlocksState): BlocksLock {
  if (s.over) return { state: s, cleared: [] };
  const board = s.board.map((r) => r.slice());
  const color = BLOCKS_KINDS.indexOf(s.piece.kind) + 1;
  let visible = false;
  for (const [cx, cy] of blocksShape(s.piece.kind, s.piece.rot)) {
    const y = s.piece.y + cy;
    board[y][s.piece.x + cx] = color;
    if (y >= BLOCKS_HIDDEN) visible = true;
  }
  const cleared = board.flatMap((row, y) => (row.every((c) => c !== 0) ? [y] : []));
  const kept = board.filter((_, y) => !cleared.includes(y));
  const nextBoard = [...cleared.map(emptyRow), ...kept];
  const lines = s.lines + cleared.length;
  const level = Math.min(BLOCKS_MAX_LEVEL, BLOCKS_START_LEVEL[s.start] + Math.floor(lines / BLOCKS_LINES_PER_LEVEL));
  const { kind, queue, seed } = draw(s.queue, s.seed);
  const piece = spawn(kind);
  const state: BlocksState = {
    ...s,
    board: nextBoard,
    piece,
    queue,
    swapped: false,
    seed,
    // Lines are paid at the level they were cleared at.
    score: s.score + BLOCKS_LINE_POINTS[cleared.length] * s.level,
    lines,
    level,
    pieces: s.pieces + 1,
    bestClear: Math.max(s.bestClear, cleared.length),
    over: !visible || !blocksFits(nextBoard, piece),
  };
  return { state, cleared };
}

/** Drops the piece straight down and locks it, with points for each row. */
export function blocksHardDrop(s: BlocksState): BlocksLock & { rows: number } {
  if (s.over) return { state: s, cleared: [], rows: 0 };
  const y = blocksLanding(s);
  const rows = y - s.piece.y;
  const landed = { ...s, piece: { ...s.piece, y }, score: s.score + rows * BLOCKS_HARD_POINTS };
  return { ...blocksLock(landed), rows };
}

/** The cells of the piece in the well, as [x, y] with y counted from the first row on screen. */
export function blocksPieceCells(p: BlocksPiece): [number, number][] {
  return blocksShape(p.kind, p.rot).map(([cx, cy]) => [p.x + cx, p.y + cy - BLOCKS_HIDDEN]);
}

/**
 * Most points a game can make per second of play: at most ten pieces a
 * second, each paying a hard drop from the top and, at the highest level,
 * its share of a four-line clear (four lines take ten pieces).
 */
export const BLOCKS_MAX_POINTS_PER_SECOND =
  10 * (TOTAL_ROWS * BLOCKS_HARD_POINTS + (BLOCKS_LINE_POINTS[4] * BLOCKS_MAX_LEVEL) / 10);
