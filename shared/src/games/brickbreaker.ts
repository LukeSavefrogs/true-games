import { randomItem, type Rng } from '../random';

/*
 * Brick Breaker, a single-player game: levels of bricks one after the other,
 * faster and faster, with three lives. Here are the levels, the points and
 * the bounce on the paddle; the client moves the balls (see BrickScene.ts).
 * Lengths are in units of the field, BB_W × BB_H, y going down.
 */

export const BB_W = 360;
export const BB_H = 520;
export const BB_COLS = 9;
/** Room taken by a brick, with the gap around it. */
export const BB_CELL_W = BB_W / BB_COLS;
export const BB_CELL_H = 20;
export const BB_BRICK_W = BB_CELL_W - 3;
export const BB_BRICK_H = BB_CELL_H - 3;
/** Where the first row of bricks starts. */
export const BB_TOP = 44;
export const BB_BALL_R = 7;
export const BB_PADDLE_H = 12;
/** Top of the paddle. */
export const BB_PADDLE_Y = 478;
export const BB_LIVES = 3;
export const BB_MAX_LIVES = 5;
/** Most balls in play at once. */
export const BB_MAX_BALLS = 9;

export type BrickDifficulty = 'easy' | 'medium' | 'hard';
export const BB_DIFFICULTIES: readonly BrickDifficulty[] = ['easy', 'medium', 'hard'];

const PADDLE_W: Record<BrickDifficulty, number> = { easy: 92, medium: 78, hard: 66 };
const BASE_SPEED: Record<BrickDifficulty, number> = { easy: 280, medium: 330, hard: 380 };
/** Speed added at every level, up to BB_MAX_SPEED. */
const LEVEL_SPEED = 12;
export const BB_MAX_SPEED = 540;

export type BrickPower = 'wide' | 'multi' | 'slow' | 'fire' | 'aim' | 'life';
/** What to avoid: a shorter paddle, faster balls, a paddle that can't move. */
export type BrickMalus = 'narrow' | 'fast' | 'freeze';
export type BrickDrop = BrickPower | BrickMalus;
export const BB_MALUSES: readonly BrickMalus[] = ['narrow', 'fast', 'freeze'];
export const bbIsMalus = (d: BrickDrop): d is BrickMalus => (BB_MALUSES as readonly BrickDrop[]).includes(d);

/** How long a drop lasts, for those that end. */
export const BB_DROP_MS = {
  wide: 12_000,
  slow: 8_000,
  fire: 6_000,
  aim: 12_000,
  narrow: 10_000,
  fast: 8_000,
  freeze: 1_000,
} as const;
/** What each one caught does to the paddle or to the balls: they add up, within the limits. */
const PADDLE_SCALE = { wide: 1.5, narrow: 0.65, min: 0.45, max: 2.25 };
const PACE = { slow: 0.65, fast: 1.3, min: 0.45, max: 1.6 };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const POWER_CHANCE = 0.25;
const MALUS_CHANCE = 0.08;
/** The rarer ones are listed fewer times. */
const POWER_BAG: readonly BrickPower[] = [
  'wide',
  'wide',
  'wide',
  'wide',
  'multi',
  'multi',
  'multi',
  'slow',
  'slow',
  'slow',
  'fire',
  'fire',
  'aim',
  'aim',
  'life',
];
const MALUS_BAG: readonly BrickMalus[] = ['narrow', 'narrow', 'fast', 'fast', 'freeze'];

/** Points of a brick, times the hits it takes, for each brick broken since the paddle, up to BB_MAX_STREAK. */
export const BB_BRICK_POINTS = 10;
export const BB_MAX_STREAK = 5;
/** Points for clearing a level, times its number up to the last of BB_LEVELS. */
export const BB_LEVEL_POINTS = 100;

/** A brick that never breaks. */
export const BB_STEEL = 9;

/** The levels: '1' to '3' are the hits a brick takes, '#' never breaks, '.' is empty. */
export const BB_LEVELS: readonly (readonly string[])[] = [
  // Wall
  ['111111111', '111111111', '111111111', '111111111'],
  // Pyramid
  ['....2....', '...212...', '..21112..', '.2111112.', '211111112'],
  // Checkerboard
  ['1.2.1.2.1', '.1.2.1.2.', '2.1.2.1.2', '.2.1.2.1.', '1.2.1.2.1', '.1.2.1.2.'],
  // Heart
  ['.22...22.', '2112.2112', '211121112', '211111112', '.2111112.', '..21112..', '...212...', '....2....'],
  // Columns
  ['2.1.3.1.2', '2.1.3.1.2', '2.1.3.1.2', '2.1.3.1.2', '2.1.3.1.2', '#.1.#.1.#'],
  // Castle
  ['2.2.2.2.2', '222222222', '211111112', '211#1#112', '2111.1112', '2111.1112'],
  // Butterfly
  ['33.....33', '3213.3123', '321131123', '.3211123.', '321131123', '3213.3123', '33.....33'],
  // Bunker
  ['.1111111.', '122222221', '123333321', '123111321', '123111321', '1##...##1'],
  // Rain
  ['3..2..1..', '.3..2..1.', '..3..2..1', '1..3..2..', '.1..3..2.', '..1..3..2', '#..1..3..', '.2..1..3.'],
  // Fortress
  ['333333333', '3.......3', '3.22222.3', '3.21112.3', '3.21112.3', '3.22222.3', '3.......3', '##33.33##'],
  // Zigzag
  ['333333...', '...222222', '111111...', '...333333', '222222...', '...111111', '#..333..#'],
  // Alien
  ['..3...3..', '...3.3...', '..33333..', '.33#3#33.', '322222223', '3.22222.3', '3.2...2.3', '...3.3...'],
  // Hourglass
  ['333333333', '.3222223.', '..32123..', '...323...', '....#....', '...313...', '..31113..', '.3111113.', '333333333'],
  // Target
  ['.3333333.', '3.......3', '3.22222.3', '3.2...2.3', '3.2.#.2.3', '3.2...2.3', '3.22222.3', '3.......3', '.3333333.'],
  // Citadel
  ['3#3.3.3#3', '333333333', '322222223', '32#222#23', '322111223', '32.1.1.23', '333...333', '#33...33#', '.3333333.'],
  // Diamond
  ['....3....', '...323...', '..32123..', '.3211123.', '321#1#123', '.3211123.', '..32123..', '...323...', '....3....'],
  // Tree
  ['....3....', '...222...', '..23232..', '...222...', '..22322..', '.2322232.', '322222223', '...#3#...'],
  // Waves
  ['33..33..3', '.33..33..', '..22..22.', '2..22..22', '11..11..1', '.11..11..', '..33..33.', '#..33..33'],
  // Smile
  ['.3333333.', '322222223', '32#222#23', '322222223', '323222323', '322333223', '322222223', '.3333333.'],
  // Mushroom
  ['..33333..', '.3113113.', '311333113', '333333333', '313333313', '.3222223.', '...222...', '..22222..', '..#222#..'],
  // Windows
  [
    '333.3.333',
    '3.3.3.3.3',
    '333.3.333',
    '....#....',
    '222222222',
    '2.2.2.2.2',
    '222222222',
    '....#....',
    '333.3.333',
    '3.3.3.3.3',
  ],
  // Rocket
  ['....3....', '...323...', '...323...', '..32123..', '..32#23..', '..32123..', '.3321233.', '33.323.33', '3..#.#..3'],
  // Skull
  ['.3333333.', '333333333', '3..333..3', '3.#333#.3', '3333.3333', '.3333333.', '..3.3.3..', '..3.3.3..'],
  // Spiral
  ['333333333', '........3', '2222222.3', '2.....2.3', '2.111.2.3', '2.1...2.3', '2.22222.3', '2.......3', '333333333'],
  // Crown
  ['3...3...3', '33.333.33', '333333333', '323232323', '322222223', '3#3#3#3#3', '333333333'],
  // Maze
  ['333333333', '3.#3.3#.3', '3.#3.3#.3', '3.33333.3', '3.......3', '33#333#33', '2.2.2.2.2', '222222222'],
  // Hive
  ['.33.33.33', '33.33.33.', '.22.22.22', '22.22.22.', '.33.33.33', '33.33.33.', '.22#22#22', '22.22.22.'],
  // Eye
  ['...333...', '..32223..', '.3222223.', '322111223', '32#1.1#23', '322111223', '.3222223.', '..32223..', '...333...'],
  // Vault
  ['333333333', '3##333##3', '3#33333#3', '3#32223#3', '3#32123#3', '3#32223#3', '3#33333#3', '3#.....#3', '333333333'],
  // Throne
  [
    '#3333333#',
    '333333333',
    '3322#2233',
    '332#3#233',
    '322333223',
    '3#33333#3',
    '333222333',
    '#33#3#33#',
    '333333333',
    '3.3.3.3.3',
  ],
];

const parse = (rows: readonly string[]) =>
  rows.flatMap((row) => [...row].map((c) => (c === '.' ? 0 : c === '#' ? BB_STEEL : Number(c))));

export interface BrickBreakerState {
  difficulty: BrickDifficulty;
  /** From 1; past the last of BB_LEVELS they start again, faster. */
  level: number;
  /** Hits left of each brick, row by row: 0 is empty, BB_STEEL never breaks. */
  bricks: number[];
  score: number;
  lives: number;
  /** Bricks broken since the ball last touched the paddle. */
  streak: number;
  over: boolean;
}

/** The bricks of a level, as they are at its start. */
export const bbBricks = (level: number) => parse(BB_LEVELS[(level - 1) % BB_LEVELS.length]);

export function bbSetup(difficulty: BrickDifficulty): BrickBreakerState {
  return { difficulty, level: 1, bricks: bbBricks(1), score: 0, lives: BB_LIVES, streak: 0, over: false };
}

/** Speed of the balls (units per second). */
export const bbSpeed = (difficulty: BrickDifficulty, level: number) =>
  Math.min(BB_MAX_SPEED, BASE_SPEED[difficulty] + (level - 1) * LEVEL_SPEED);

/** The drops that add up, each with when it ends: first the one that ends first. */
export type BrickStack = Record<'wide' | 'narrow' | 'slow' | 'fast', number[]>;
const OPPOSITE = { wide: 'narrow', narrow: 'wide', slow: 'fast', fast: 'slow' } as const;
/** Most of the same drop active at once: one more takes the place of the first. */
const BB_MAX_STACK = 2;

export const bbNoStack = (): BrickStack => ({ wide: [], narrow: [], slow: [], fast: [] });

/** The drops active after catching `kind`: it cancels the first of its opposites or, without any, adds up. */
export function bbStack(stack: BrickStack, kind: keyof BrickStack, now: number): BrickStack {
  const against = OPPOSITE[kind];
  const opposites = stack[against].filter((until) => until > now);
  if (opposites.length > 0) return { ...stack, [against]: opposites.slice(1) };
  const same = stack[kind].filter((until) => until > now);
  return { ...stack, [kind]: [...same, now + BB_DROP_MS[kind]].slice(-BB_MAX_STACK) };
}

/** How much faster or slower the balls go, with that many of each drop active. */
export const bbPace = (slow = 0, fast = 0) => clamp(PACE.slow ** slow * PACE.fast ** fast, PACE.min, PACE.max);

/** Width of the paddle, with that many of each drop active. */
export const bbPaddleWidth = (difficulty: BrickDifficulty, wide = 0, narrow = 0) =>
  PADDLE_W[difficulty] *
  clamp(PADDLE_SCALE.wide ** wide * PADDLE_SCALE.narrow ** narrow, PADDLE_SCALE.min, PADDLE_SCALE.max);

/** Centre of the brick at `index`. */
export const bbBrickCentre = (index: number) => ({
  x: ((index % BB_COLS) + 0.5) * BB_CELL_W,
  y: BB_TOP + (Math.floor(index / BB_COLS) + 0.5) * BB_CELL_H,
});

/** No brick left to break. */
export const bbCleared = (bricks: readonly number[]) => bricks.every((b) => b === 0 || b === BB_STEEL);

export interface BrickHit {
  state: BrickBreakerState;
  /** Points made, 0 if the brick is still there. */
  points: number;
  broken: boolean;
}

/** A ball hits a brick. A ball on fire breaks it at once, unless it's steel. */
export function bbHit(s: BrickBreakerState, index: number, fire = false): BrickHit {
  const left = s.bricks[index];
  if (!left || left === BB_STEEL) return { state: s, points: 0, broken: false };
  const bricks = s.bricks.slice();
  bricks[index] = fire ? 0 : left - 1;
  if (bricks[index] > 0) return { state: { ...s, bricks }, points: 0, broken: false };
  const streak = Math.min(BB_MAX_STREAK, s.streak + 1);
  const points = BB_BRICK_POINTS * bbBricks(s.level)[index] * streak;
  return { state: { ...s, bricks, streak, score: s.score + points }, points, broken: true };
}

/** A ball touches the paddle: the streak starts again. */
export const bbTouch = (s: BrickBreakerState): BrickBreakerState => (s.streak === 0 ? s : { ...s, streak: 0 });

export const bbLevelBonus = (level: number) => BB_LEVEL_POINTS * Math.min(level, BB_LEVELS.length);

/** The bonuses of the first `cleared` levels: a game that cleared them has at least these points. */
export function bbClearedBonus(cleared: number) {
  let sum = 0;
  for (let level = 1; level <= cleared; level++) sum += bbLevelBonus(level);
  return sum;
}

/** The level is cleared: its bonus, then the next one. */
export const bbNextLevel = (s: BrickBreakerState): BrickBreakerState => ({
  ...s,
  level: s.level + 1,
  bricks: bbBricks(s.level + 1),
  score: s.score + bbLevelBonus(s.level),
  streak: 0,
});

/** The last ball is lost. */
export const bbMiss = (s: BrickBreakerState): BrickBreakerState => ({
  ...s,
  lives: s.lives - 1,
  streak: 0,
  over: s.lives <= 1,
});

export const bbExtraLife = (s: BrickBreakerState): BrickBreakerState => ({
  ...s,
  lives: Math.min(BB_MAX_LIVES, s.lives + 1),
});

/** The power-up or the malus a broken brick drops, if any. */
export function bbDrop(rng: Rng = Math.random): BrickDrop | null {
  const roll = rng();
  if (roll < POWER_CHANCE) return randomItem(POWER_BAG, rng);
  return roll < POWER_CHANCE + MALUS_CHANCE ? randomItem(MALUS_BAG, rng) : null;
}

/** Steepest bounce on the paddle's ends, from the vertical. */
const MAX_BOUNCE = (60 * Math.PI) / 180;

/** Direction (length 1) of a ball leaving the paddle: `offset` goes from -1, its left end, to 1. */
export function bbBounce(offset: number) {
  const angle = Math.max(-1, Math.min(1, offset)) * MAX_BOUNCE;
  return { x: Math.sin(angle), y: -Math.cos(angle) };
}

/** Least share of the speed that goes up or down: a flatter ball would take forever to come back. */
const MIN_VERTICAL = 0.25;

/** The velocity at the given speed, never too flat. */
export function bbSteady(vx: number, vy: number, speed: number) {
  const length = Math.hypot(vx, vy);
  if (length < 1e-6) return { x: 0, y: -speed };
  let x = vx / length;
  let y = vy / length;
  if (Math.abs(y) < MIN_VERTICAL) {
    y = y < 0 ? -MIN_VERTICAL : MIN_VERTICAL;
    x = Math.sign(x) * Math.sqrt(1 - MIN_VERTICAL ** 2);
  }
  return { x: x * speed, y: y * speed };
}

/** Whether a ball at (x, y) touches a brick that stops it: all of them, or only steel with the ball on fire. */
function touchesBrick(bricks: readonly number[], x: number, y: number, fire: boolean) {
  const col = Math.floor(x / BB_CELL_W);
  const row = Math.floor((y - BB_TOP) / BB_CELL_H);
  for (let r = Math.max(0, row - 1); r <= row + 1; r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(BB_COLS - 1, col + 1); c++) {
      const brick = bricks[r * BB_COLS + c];
      if (!brick || (fire && brick !== BB_STEEL)) continue;
      const centre = bbBrickCentre(r * BB_COLS + c);
      const dx = Math.max(0, Math.abs(x - centre.x) - BB_BRICK_W / 2);
      const dy = Math.max(0, Math.abs(y - centre.y) - BB_BRICK_H / 2);
      if (Math.hypot(dx, dy) < BB_BALL_R) return true;
    }
  }
  return false;
}

export interface BallPath {
  /** The centre of the ball at every unit of the way. */
  points: { x: number; y: number }[];
  /** What it meets: a brick, or the height of the paddle. */
  end: 'brick' | 'paddle';
}

/** The way of a ball from (x, y) towards (dx, dy), off the walls, up to the first brick or the paddle. */
export function bbPath(
  bricks: readonly number[],
  from: { x: number; y: number },
  dir: { x: number; y: number },
  fire = false,
): BallPath {
  const length = Math.hypot(dir.x, dir.y) || 1;
  let { x, y } = from;
  let dx = dir.x / length;
  let dy = dir.y / length;
  const points = [{ x, y }];
  const floor = BB_PADDLE_Y - BB_BALL_R;
  // Never endless: a ball is never flat (see bbSteady), so it comes back well before this.
  for (let i = 0; i < 6000; i++) {
    x += dx;
    y += dy;
    if (x < BB_BALL_R || x > BB_W - BB_BALL_R) {
      x = 2 * (x < BB_BALL_R ? BB_BALL_R : BB_W - BB_BALL_R) - x;
      dx = -dx;
    }
    if (y < BB_BALL_R) {
      y = 2 * BB_BALL_R - y;
      dy = -dy;
    }
    if (touchesBrick(bricks, x, y, fire)) return { points, end: 'brick' };
    points.push({ x, y });
    if (dy > 0 && y >= floor) break;
  }
  return { points, end: 'paddle' };
}

/** More points than this per second, over a whole game, can't be true: only a ball on fire does better, and not for long. */
export const BB_MAX_POINTS_PER_SECOND = 600;
