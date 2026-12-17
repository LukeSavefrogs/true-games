/*
 * Acchiappa la talpa (whack-a-mole): a single-player game, played only on the
 * device. Like Snake it isn't a `TurnBasedGame`: these pure rules run in the
 * client, driven by its clock (`moleAdvance`) and taps (`moleWhack`).
 */
import { randomInt, type Rng } from '../random';

/** Holes in the meadow, 3 × 3. */
export const MOLE_HOLES = 9;

/** Length of a timed game. */
export const MOLE_GAME_MS = 60_000;

/** Lives at the start of a "three lives" game. */
export const MOLE_LIVES = 3;

/**
 * How a game goes: `lives` starts slow and speeds up until three moles get
 * away (no time limit); the others last a minute at a steady difficulty.
 */
export type MoleLevel = 'lives' | 'easy' | 'medium' | 'hard';
export const MOLE_LEVELS: readonly MoleLevel[] = ['lives', 'easy', 'medium', 'hard'];

/**
 * Who peeks out: a mole (+1), a golden one (+3, quick), one with a helmet
 * (two hits, +2) and a bunny, never to hit.
 */
export type MoleKind = 'mole' | 'gold' | 'helmet' | 'bunny';

/** Points of each kind, before the combo. */
export const MOLE_POINTS: Record<Exclude<MoleKind, 'bunny'>, number> = { mole: 1, gold: 3, helmet: 2 };

/** Points lost hitting a bunny in a timed game (in "three lives" it costs a life). */
export const MOLE_BUNNY_PENALTY = 2;

/** Hits in a row (without misses) for each step of the combo, and its top. */
export const MOLE_COMBO_STEP = 5;
export const MOLE_COMBO_MAX = 4;

/** A whacked creature stays out, dizzy, this long. */
export const MOLE_DIZZY_MS = 400;

/** A hole stays empty at least this long after someone went down. */
const HOLE_REST_MS = 300;

/** How long creatures stay out, how often they come and how many at once. */
interface Pace {
  upMs: number;
  gapMs: number;
  maxUp: number;
}

const PACE: Record<Exclude<MoleLevel, 'lives'>, Pace> = {
  easy: { upMs: 1400, gapMs: 900, maxUp: 1 },
  medium: { upMs: 1100, gapMs: 650, maxUp: 2 },
  hard: { upMs: 850, gapMs: 450, maxUp: 3 },
};

/** Moles to hit in "three lives" before each speed-up. */
export const MOLE_LIVES_STEP = 10;

/** The pace now: a timed game gets 20% faster over its minute; "three lives" from Easy, faster every 10 hits. */
export function molePace(state: Pick<MoleState, 'level' | 'ms' | 'hits'>): Pace {
  if (state.level === 'lives') {
    const steps = Math.floor(state.hits / MOLE_LIVES_STEP);
    const f = Math.max(0.55, 0.93 ** steps);
    return {
      upMs: Math.round(PACE.easy.upMs * f),
      gapMs: Math.round(PACE.easy.gapMs * f),
      maxUp: Math.min(3, 1 + Math.floor(steps / 2)),
    };
  }
  const base = PACE[state.level];
  const f = 1 - 0.2 * Math.min(1, state.ms / MOLE_GAME_MS);
  return { upMs: Math.round(base.upMs * f), gapMs: Math.round(base.gapMs * f), maxUp: base.maxUp };
}

export interface MoleCritter {
  kind: MoleKind;
  /** Game time when it came out and when it goes back down. */
  upAt: number;
  downAt: number;
  /** Hits taken (a helmet needs two). */
  hits: number;
  /** Whacked: it shows dizzy until `downAt`, and can't be hit again. */
  dizzy: boolean;
}

export interface MoleState {
  level: MoleLevel;
  /** Game time, in milliseconds, without pauses. */
  ms: number;
  /** One per hole: who is out, or null. */
  holes: (MoleCritter | null)[];
  /** Game time from which each hole can be used again. */
  freeAt: number[];
  nextAt: number;
  score: number;
  /** Hits in a row, without misses or escapes. */
  streak: number;
  /** Creatures whacked (moles of any kind, not bunnies). */
  hits: number;
  lives: number;
  over: boolean;
}

/** What happened in a step or a tap, for sounds and the floating points. */
export type MoleEvent =
  | { type: 'hit'; hole: number; kind: MoleKind; points: number }
  | { type: 'bonk'; hole: number }
  | { type: 'bunny'; hole: number; points: number }
  | { type: 'miss'; hole: number }
  | { type: 'escape'; hole: number; kind: MoleKind; lifeLost: boolean };

export function moleStart(level: MoleLevel): MoleState {
  return {
    level,
    ms: 0,
    holes: Array(MOLE_HOLES).fill(null),
    freeAt: Array(MOLE_HOLES).fill(0),
    nextAt: 600,
    score: 0,
    streak: 0,
    hits: 0,
    lives: level === 'lives' ? MOLE_LIVES : 0,
    over: false,
  };
}

/** Times the points of a hit: ×1, then one more every 5 hits in a row, up to ×4. */
export const moleCombo = (streak: number) => Math.min(MOLE_COMBO_MAX, 1 + Math.floor(streak / MOLE_COMBO_STEP));

/** Seconds left in a timed game. */
export const moleSecondsLeft = (s: MoleState) =>
  s.level === 'lives' ? null : Math.max(0, Math.ceil((MOLE_GAME_MS - s.ms) / 1000));

function pickKind(state: MoleState, rng: Rng): MoleKind {
  const r = rng();
  // Few surprises at the very start, so a first game begins plainly.
  if (state.hits < 3) return 'mole';
  if (r < 0.08) return 'gold';
  if (r < 0.2) return 'helmet';
  if (r < 0.32) return 'bunny';
  return 'mole';
}

const STAY: Record<MoleKind, number> = { mole: 1, gold: 0.65, helmet: 1.35, bunny: 1 };

/**
 * Moves the game forward by `dt` milliseconds: creatures go back down (an
 * unhit mole getting away breaks the combo, and costs a life in "three
 * lives"), new ones come out, a timed game ends after a minute.
 */
export function moleAdvance(state: MoleState, dt: number, rng: Rng = Math.random) {
  if (state.over) return { state, events: [] as MoleEvent[] };
  const s: MoleState = { ...state, holes: state.holes.slice(), freeAt: state.freeAt.slice(), ms: state.ms + dt };
  const events: MoleEvent[] = [];
  for (let i = 0; i < MOLE_HOLES; i++) {
    const c = s.holes[i];
    if (!c || c.downAt > s.ms) continue;
    s.holes[i] = null;
    s.freeAt[i] = c.downAt + HOLE_REST_MS;
    if (c.dizzy || c.kind === 'bunny') continue;
    s.streak = 0;
    // A golden mole is a bonus: missing it costs nothing more.
    const lifeLost = s.level === 'lives' && c.kind !== 'gold';
    if (lifeLost) s.lives--;
    events.push({ type: 'escape', hole: i, kind: c.kind, lifeLost });
  }
  if ((s.level === 'lives' && s.lives <= 0) || (s.level !== 'lives' && s.ms >= MOLE_GAME_MS)) {
    return { state: { ...s, holes: s.holes.map(() => null), lives: Math.max(0, s.lives), over: true }, events };
  }
  if (s.ms >= s.nextAt) {
    const pace = molePace(s);
    const up = s.holes.filter((c) => c && !c.dizzy).length;
    const free = s.holes.flatMap((c, i) => (c === null && s.freeAt[i] <= s.ms ? [i] : []));
    if (up < pace.maxUp && free.length > 0) {
      const kind = pickKind(s, rng);
      const hole = free[randomInt(free.length, rng)];
      s.holes[hole] = { kind, upAt: s.ms, downAt: s.ms + Math.round(pace.upMs * STAY[kind]), hits: 0, dizzy: false };
      s.nextAt = s.ms + Math.round(pace.gapMs * (0.7 + 0.6 * rng()));
    } else {
      s.nextAt = s.ms + 100;
    }
  }
  return { state: s, events };
}

/** A tap on a hole: a hit, a helmet bonk, a bunny, or a miss (which breaks the combo). */
export function moleWhack(state: MoleState, hole: number) {
  const c = state.holes[hole];
  if (state.over || hole < 0 || hole >= MOLE_HOLES) return { state, event: null };
  const s: MoleState = { ...state, holes: state.holes.slice() };
  if (!c || c.dizzy) {
    // Tapping a dizzy one again isn't a miss: a double tap mustn't punish.
    if (c?.dizzy) return { state, event: null };
    s.streak = 0;
    return { state: s, event: { type: 'miss', hole } as MoleEvent };
  }
  const dizzy = { ...c, dizzy: true, hits: c.hits + 1, downAt: s.ms + MOLE_DIZZY_MS };
  if (c.kind === 'bunny') {
    s.holes[hole] = dizzy;
    s.streak = 0;
    if (s.level === 'lives') {
      s.lives--;
      if (s.lives <= 0) s.over = true;
      return { state: s, event: { type: 'bunny', hole, points: 0 } as MoleEvent };
    }
    const points = -Math.min(MOLE_BUNNY_PENALTY, s.score);
    s.score += points;
    return { state: s, event: { type: 'bunny', hole, points } as MoleEvent };
  }
  if (c.kind === 'helmet' && c.hits === 0) {
    // The helmet flies off; it stays out a little longer for the second hit.
    s.holes[hole] = { ...c, hits: 1, downAt: Math.max(c.downAt, s.ms + 500) };
    return { state: s, event: { type: 'bonk', hole } as MoleEvent };
  }
  const points = MOLE_POINTS[c.kind] * moleCombo(s.streak);
  s.holes[hole] = dizzy;
  s.streak++;
  s.hits++;
  s.score += points;
  return { state: s, event: { type: 'hit', hole, kind: c.kind, points } as MoleEvent };
}

/** Most points a second can give (used to reject impossible results). */
export const MOLE_MAX_POINTS_PER_SECOND = 30;
