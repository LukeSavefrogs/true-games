/*
 * Snake: a single-player game, played only on the device. It isn't a
 * `TurnBasedGame` (there are no rooms, results or points), so it isn't in
 * the registry: these pure rules run in the client, and tests cover them.
 */
import type { Rng } from '../random';

export type SnakeDir = 'up' | 'down' | 'left' | 'right';

export const SNAKE_DIRS: readonly SnakeDir[] = ['up', 'down', 'left', 'right'];

export const SNAKE_FRUITS = ['cherry', 'redApple', 'greenApple', 'strawberry', 'banana'] as const;
export type SnakeFruitKind = (typeof SNAKE_FRUITS)[number];

/** Fruits on the grid at the same time, at most. */
export const SNAKE_MAX_FRUITS = 3;

/** Columns of the grid; rows depend on the space on screen (at least as many). */
export const SNAKE_COLS = 12;
export const SNAKE_MAX_ROWS = 2 * SNAKE_COLS;

/** Fruits to eat before the walls let the snake through to the other side. */
export const SNAKE_WRAP_AFTER = 20;

/** Fruits to eat before shield potions start to show up. */
export const SNAKE_POTION_AFTER = 30;

/** Chance that a potion shows up after eating a fruit, with none on the grid and no shield on. */
export const SNAKE_POTION_CHANCE = 0.2;

/** Play time a potion's shield lasts, in milliseconds. */
export const SNAKE_SHIELD_MS = 8000;

/** Length of the snake at the start. */
export const SNAKE_START_LENGTH = 3;

export type SnakeSpeed = 'classic' | 'easy' | 'medium' | 'hard';
export const SNAKE_SPEEDS: readonly SnakeSpeed[] = ['classic', 'easy', 'medium', 'hard'];

const HARD_MS = 85;

/**
 * Milliseconds per step: fixed, or (classic) from `start` faster by `step`
 * per fruit, down to `min`. Classic stops at Hard's pace.
 */
const PACE: Record<SnakeSpeed, { start: number; step: number; min: number }> = {
  classic: { start: 190, step: 4, min: HARD_MS },
  easy: { start: 190, step: 0, min: 190 },
  medium: { start: 130, step: 0, min: 130 },
  hard: { start: HARD_MS, step: 0, min: HARD_MS },
};

export interface SnakeCell {
  x: number;
  y: number;
}

export interface SnakeFruit extends SnakeCell {
  kind: SnakeFruitKind;
}

export interface SnakeState {
  cols: number;
  rows: number;
  /** Head first. */
  body: SnakeCell[];
  dir: SnakeDir;
  fruits: SnakeFruit[];
  /** Fruits eaten in this game. */
  eaten: number;
  /** The shield potion on the grid, if any. */
  potion: SnakeCell | null;
  /** Play time left to the shield, in milliseconds (0: no shield). */
  shieldMs: number;
  /** Potions taken in this game. */
  potions: number;
  /** Times the shield let the snake through its own body in this game. */
  crossings: number;
  over: boolean;
}

const DELTA: Record<SnakeDir, SnakeCell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<SnakeDir, SnakeDir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

export const isSnakeDir = (d: unknown): d is SnakeDir => SNAKE_DIRS.includes(d as SnakeDir);

/** Milliseconds between two steps with `speed`, after eating `eaten` fruits. */
export function snakeStepMs(speed: SnakeSpeed, eaten: number): number {
  const { start, step, min } = PACE[speed];
  return Math.max(min, start - step * eaten);
}

const same = (a: SnakeCell, b: SnakeCell) => a.x === b.x && a.y === b.y;

/** Rows to use for a grid with this many rows of room, within the limits. */
export function snakeRows(room: number): number {
  return Math.min(Math.max(Math.floor(room), SNAKE_COLS), SNAKE_MAX_ROWS);
}

/** Cells with nothing on them, as indexes (row by row). */
function freeCells(state: SnakeState): number[] {
  const things = [...state.body, ...state.fruits, ...(state.potion ? [state.potion] : [])];
  const taken = new Set(things.map((c) => c.y * state.cols + c.x));
  const free: number[] = [];
  for (let i = 0; i < state.cols * state.rows; i++) if (!taken.has(i)) free.push(i);
  return free;
}

/**
 * Adds fruits up to SNAKE_MAX_FRUITS on free cells, each of a kind not on
 * the grid yet.
 */
function fillFruits(state: SnakeState, rng: Rng): SnakeFruit[] {
  const fruits = [...state.fruits];
  const free = freeCells(state);
  while (fruits.length < SNAKE_MAX_FRUITS && free.length > 0) {
    const [i] = free.splice(Math.floor(rng() * free.length), 1);
    const kinds = SNAKE_FRUITS.filter((k) => !fruits.some((f) => f.kind === k));
    const kind = kinds[Math.floor(rng() * kinds.length)];
    fruits.push({ x: i % state.cols, y: Math.floor(i / state.cols), kind });
  }
  return fruits;
}

/** The potion on the grid after eating a fruit: now and then a new one, on a free cell. */
function nextPotion(state: SnakeState, rng: Rng): SnakeCell | null {
  if (state.potion || state.shieldMs > 0 || state.eaten < SNAKE_POTION_AFTER) return state.potion;
  if (rng() >= SNAKE_POTION_CHANCE) return null;
  const free = freeCells(state);
  if (free.length === 0) return null;
  const i = free[Math.floor(rng() * free.length)];
  return { x: i % state.cols, y: Math.floor(i / state.cols) };
}

/** A new game: the snake on the left of the middle row, going right. */
export function snakeSetup(rows: number, rng: Rng = Math.random, cols = SNAKE_COLS): SnakeState {
  const y = Math.floor(rows / 2);
  const head = Math.floor(cols / 3);
  const body = Array.from({ length: SNAKE_START_LENGTH }, (_, i) => ({ x: head - i, y }));
  const state: SnakeState = {
    cols,
    rows,
    body,
    dir: 'right',
    fruits: [],
    eaten: 0,
    potion: null,
    shieldMs: 0,
    potions: 0,
    crossings: 0,
    over: false,
  };
  return { ...state, fruits: fillFruits(state, rng) };
}

/** False when `dir` would turn the snake back on itself. */
export function snakeCanTurn(current: SnakeDir, dir: SnakeDir): boolean {
  return dir !== OPPOSITE[current];
}

/**
 * Share of a step during which a turn still counts from the cell the head
 * just left: on screen the head glides between cells, and until halfway it
 * still looks like it is in the old one.
 */
export const SNAKE_TURN_GRACE = 0.5;

/**
 * The step from `before` to `after` taken again towards `dir`, for a turn
 * asked early in that step (see SNAKE_TURN_GRACE), so the snake turns where
 * the player sees its head. Null when the step can't be taken again: it was
 * already a turn, it ate a fruit, took a potion or ended the game, or `dir` wouldn't turn.
 */
export function snakeRetakeStep(
  before: SnakeState,
  after: SnakeState,
  dir: SnakeDir,
  rng: Rng = Math.random,
): SnakeState | null {
  const straight = after.dir === before.dir && !after.over;
  const took = after.eaten !== before.eaten || after.potions !== before.potions;
  if (!straight || took || dir === before.dir || !snakeCanTurn(before.dir, dir)) return null;
  return snakeStep(before, dir, rng);
}

/** True once the snake has eaten enough fruits to go through the walls. */
export const snakeWraps = (state: SnakeState) => state.eaten >= SNAKE_WRAP_AFTER;

/** The state after `ms` of play: the shield wears off. Call it before the step that ends that time. */
export function snakeElapse(state: SnakeState, ms: number): SnakeState {
  return state.shieldMs > 0 ? { ...state, shieldMs: Math.max(0, state.shieldMs - ms) } : state;
}

/**
 * Moves the snake one cell towards `dir` (ignored if it goes back). Eating
 * a fruit makes it one cell longer; hitting its body ends the game, unless
 * a potion's shield is on, and so does hitting a wall until
 * SNAKE_WRAP_AFTER fruits, then it comes back in from the opposite side.
 * Only the cell the head enters counts: a shield that ends while the head
 * is over the body is safe, as long as the next cell is free.
 */
export function snakeStep(state: SnakeState, dir: SnakeDir = state.dir, rng: Rng = Math.random): SnakeState {
  if (state.over) return state;
  const heading = snakeCanTurn(state.dir, dir) ? dir : state.dir;
  const d = DELTA[heading];
  let head = { x: state.body[0].x + d.x, y: state.body[0].y + d.y };
  if (snakeWraps(state)) {
    head = { x: (head.x + state.cols) % state.cols, y: (head.y + state.rows) % state.rows };
  }
  const fruit = state.fruits.find((f) => same(f, head));
  // The tail moves away in this step, unless the snake grows.
  const body = fruit ? state.body : state.body.slice(0, -1);
  const out = head.x < 0 || head.y < 0 || head.x >= state.cols || head.y >= state.rows;
  const onBody = body.some((c) => same(c, head));
  if (out || (onBody && state.shieldMs === 0)) return { ...state, dir: heading, over: true };
  const drinks = state.potion !== null && same(state.potion, head);
  const next: SnakeState = {
    ...state,
    dir: heading,
    body: [head, ...body],
    fruits: fruit ? state.fruits.filter((f) => f !== fruit) : state.fruits,
    eaten: state.eaten + (fruit ? 1 : 0),
    potion: drinks ? null : state.potion,
    shieldMs: drinks ? SNAKE_SHIELD_MS : state.shieldMs,
    potions: state.potions + (drinks ? 1 : 0),
    crossings: state.crossings + (onBody ? 1 : 0),
  };
  if (!fruit) return next;
  const fed = { ...next, fruits: fillFruits(next, rng) };
  return { ...fed, potion: nextPotion(fed, rng) };
}
