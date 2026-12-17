/*
 * Acchiappa la talpa (whack-a-mole): played alone on the device (the `mole*`
 * rules, run in the client, driven by its clock with `moleAdvance` and by
 * taps with `moleWhack`), or as a 1 vs 1 online duel on one shared meadow
 * (`mole`, at the end), where each creature goes to whoever hits it first.
 */
import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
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
export function moleAdvance(state: MoleState, dt: number, rng: Rng = Math.random, spawn = true) {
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
  if (spawn && s.ms >= s.nextAt) {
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

/**
 * Two players on one device, a meadow each: the creatures come out of a
 * third meadow nobody plays, and are copied into both, so both get the same
 * ones at the same time whatever they hit.
 */
export function moleAdvanceShared(source: MoleState, players: MoleState[], dt: number, rng: Rng = Math.random) {
  const next = moleAdvance(source, dt, rng).state;
  const spawned = next.holes.flatMap((c, i) => (c && source.holes[i] === null ? [[i, c] as const] : []));
  // Nobody hits the source: count what came out, so the first plain moles end as alone.
  const shared = { ...next, hits: next.hits + spawned.length };
  const results = players.map((p) => {
    const { state, events } = moleAdvance(p, dt, rng, false);
    if (state.over || spawned.length === 0) return { state, events };
    const holes = state.holes.slice();
    // A hole still showing a dizzy creature (hit late) makes room for the new one.
    for (const [i, c] of spawned) if (holes[i] === null || holes[i]!.dizzy) holes[i] = { ...c };
    return { state: { ...state, holes }, events };
  });
  return { source: shared, players: results };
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

/* ------------------------------------------------------------------ */
/* Online duel: one meadow, two players, a minute.                     */
/* ------------------------------------------------------------------ */

export type MoleDifficulty = Exclude<MoleLevel, 'lives'>;
const isDifficulty = (v: unknown): v is MoleDifficulty => v === 'easy' || v === 'medium' || v === 'hard';

export const MOLE_OPTIONS: readonly GameOption[] = [
  {
    id: 'level',
    label: msg('Difficoltà'),
    default: 'medium',
    choices: [
      { value: 'easy', label: msg('Facile') },
      { value: 'medium', label: msg('Medio') },
      { value: 'hard', label: msg('Difficile') },
    ],
  },
];

/** From the setup to the first mole: a countdown, so both players are ready. */
export const MOLE_DUEL_COUNTDOWN_MS = 3000;

/** Taps sooner than this after a creature came out are ignored: nobody sees and taps that fast. */
export const MOLE_MIN_REACTION_MS = 150;

/** Taps by one player closer than this are ignored (a script, not fingers). */
export const MOLE_MIN_TAP_GAP_MS = 40;

export interface MoleDuelCritter {
  /**
   * Random: a tap names the creature it saw, so a late tap can't hit the next
   * one, and nobody can guess the next one before it shows.
   */
  id: number;
  kind: MoleKind;
  /** When it came out (ms since the epoch): faster taps than a person can make are ignored. */
  upAt: number;
  /** When it goes back down (ms since the epoch). */
  downAt: number;
  hits: number;
  dizzy: boolean;
  /** Who whacked it (index in `players`), and the points it gave (negative for a bunny). */
  by: number | null;
  points: number;
}

export interface MoleDuelState {
  players: PlayerId[];
  level: MoleDifficulty;
  /** When the first mole can come out and when the game ends (ms since the epoch). */
  start: number;
  end: number;
  holes: (MoleDuelCritter | null)[];
  freeAt: number[];
  nextAt: number;
  scores: number[];
  streaks: number[];
  /** Each player's last tap (ms since the epoch), to ignore bursts no person can make. */
  lastTap: number[];
  /** Creatures whacked by anyone (the first few are plain moles). */
  hits: number;
  over: boolean;
}

/** A tap on `hole`, on the creature `id` the player saw there (null: the hole looked empty). */
export interface MoleDuelMove {
  hole: number;
  id: number | null;
}

/** The pace of a duel: as alone, with one more creature out at once, so both get some. */
function duelPace(s: MoleDuelState, now: number): Pace {
  const pace = molePace({ level: s.level, ms: now - s.start, hits: s.hits });
  return { ...pace, maxUp: Math.min(3, pace.maxUp + 1) };
}

export function moleDuelSetup(players: PlayerId[], options?: GameOptions, now = Date.now()): MoleDuelState {
  const start = now + MOLE_DUEL_COUNTDOWN_MS;
  return {
    players,
    level: isDifficulty(options?.level) ? options.level : 'medium',
    start,
    end: start + MOLE_GAME_MS,
    holes: Array(MOLE_HOLES).fill(null),
    freeAt: Array(MOLE_HOLES).fill(0),
    nextAt: start + 600,
    scores: players.map(() => 0),
    streaks: players.map(() => 0),
    lastTap: players.map(() => 0),
    hits: 0,
    over: false,
  };
}

/** The duel at `now`: creatures going down (an escape breaks everyone's combo), new ones, the end. */
export function moleDuelAdvance(state: MoleDuelState, now: number, rng: Rng = Math.random): MoleDuelState {
  if (state.over) return state;
  const s: MoleDuelState = { ...state, holes: state.holes.slice(), freeAt: state.freeAt.slice() };
  for (let i = 0; i < MOLE_HOLES; i++) {
    const c = s.holes[i];
    if (!c || c.downAt > now) continue;
    s.holes[i] = null;
    s.freeAt[i] = c.downAt + HOLE_REST_MS;
    if (!c.dizzy && c.kind !== 'bunny') s.streaks = s.streaks.map(() => 0);
  }
  if (now >= s.end) return { ...s, holes: s.holes.map(() => null), over: true };
  // Several spawns may be due (e.g. after a slow timer): catch up, one at a time.
  while (s.nextAt <= now) {
    const pace = duelPace(s, s.nextAt);
    const up = s.holes.filter((c) => c && !c.dizzy).length;
    const free = s.holes.flatMap((c, i) => (c === null && s.freeAt[i] <= s.nextAt ? [i] : []));
    if (up < pace.maxUp && free.length > 0) {
      const kind = pickKind({ hits: s.hits } as MoleState, rng);
      const hole = free[randomInt(free.length, rng)];
      s.holes[hole] = {
        id: 1 + randomInt(2 ** 31 - 1, rng),
        kind,
        upAt: s.nextAt,
        downAt: s.nextAt + Math.round(pace.upMs * STAY[kind]),
        hits: 0,
        dizzy: false,
        by: null,
        points: 0,
      };
      s.nextAt += Math.round(pace.gapMs * (0.7 + 0.6 * rng()));
    } else {
      s.nextAt += 100;
    }
  }
  return s;
}

function moleDuelCheck(s: MoleDuelState, raw: unknown, player: PlayerId): MoveCheck<MoleDuelMove> {
  if (!s.players.includes(player)) return { ok: false, error: msg('Non sei in questa partita') };
  if (s.over) return { ok: false, error: msg('La partita è finita') };
  const m = raw as Partial<MoleDuelMove> | null;
  if (typeof m !== 'object' || m === null || !Number.isInteger(m.hole) || m.hole! < 0 || m.hole! >= MOLE_HOLES)
    return { ok: false, error: msg('Mossa non valida') };
  if (m.id !== null && !Number.isInteger(m.id)) return { ok: false, error: msg('Mossa non valida') };
  return { ok: true, move: { hole: m.hole!, id: m.id ?? null } };
}

/** A tap at `now`: the first to hit a creature gets it; a tap that came too late does nothing. */
export function moleDuelApply(
  state: MoleDuelState,
  move: MoleDuelMove,
  player: PlayerId,
  now = Date.now(),
  rng: Rng = Math.random,
): MoleDuelState {
  const s = moleDuelAdvance(state, now, rng);
  const me = s.players.indexOf(player);
  if (s.over || me < 0 || now < s.start) return s;
  if (now - s.lastTap[me] < MOLE_MIN_TAP_GAP_MS) return s;
  const lastTap = s.lastTap.slice();
  lastTap[me] = now;
  const c = s.holes[move.hole];
  const streaks = s.streaks.slice();
  const scores = s.scores.slice();
  const holes = s.holes.slice();
  if (move.id === null) {
    // A hole that looked empty, and still is: a miss breaks this player's combo.
    if (c) return { ...s, lastTap };
    streaks[me] = 0;
    return { ...s, streaks, lastTap };
  }
  if (!c || c.id !== move.id || c.dizzy || now - c.upAt < MOLE_MIN_REACTION_MS) return { ...s, lastTap };
  const dizzy = { ...c, dizzy: true, hits: c.hits + 1, by: me, downAt: now + MOLE_DIZZY_MS };
  if (c.kind === 'bunny') {
    const points = -Math.min(MOLE_BUNNY_PENALTY, scores[me]);
    scores[me] += points;
    streaks[me] = 0;
    holes[move.hole] = { ...dizzy, points };
    return { ...s, holes, scores, streaks, lastTap };
  }
  if (c.kind === 'helmet' && c.hits === 0) {
    holes[move.hole] = { ...c, hits: 1, downAt: Math.max(c.downAt, now + 500) };
    return { ...s, holes, lastTap };
  }
  const points = MOLE_POINTS[c.kind] * moleCombo(streaks[me]);
  scores[me] += points;
  streaks[me]++;
  holes[move.hole] = { ...dizzy, points };
  return { ...s, holes, scores, streaks, lastTap, hits: s.hits + 1 };
}

/** What a player sees: times as milliseconds from now, so clocks needn't agree. */
export interface MoleDuelView {
  players: PlayerId[];
  /** Index of the viewer in `players`, -1 for spectators. */
  me: number;
  level: MoleDifficulty;
  /** Until the first mole, and until the end. */
  startsIn: number;
  timeLeft: number;
  holes: (Omit<MoleDuelCritter, 'upAt' | 'downAt'> | null)[];
  scores: number[];
  streaks: number[];
  over: boolean;
}

export function moleDuelView(s: MoleDuelState, viewer: PlayerId | null, now = Date.now()): MoleDuelView {
  return {
    players: s.players,
    me: viewer === null ? -1 : s.players.indexOf(viewer),
    level: s.level,
    startsIn: Math.max(0, s.start - now),
    timeLeft: Math.max(0, Math.min(MOLE_GAME_MS, s.end - now)),
    holes: s.holes.map(
      (c) => c && { id: c.id, kind: c.kind, hits: c.hits, dizzy: c.dizzy, by: c.by, points: c.points },
    ),
    scores: s.scores,
    streaks: s.streaks,
    over: s.over,
  };
}

export function moleDuelResult(s: MoleDuelState): GameResult | null {
  if (!s.over) return null;
  const top = Math.max(...s.scores);
  const winners = s.players.filter((_, i) => s.scores[i] === top);
  // Same points: a draw.
  return { winners: winners.length === 1 ? winners : [] };
}

export const mole: TurnBasedGame<MoleDuelState, MoleDuelMove> = {
  id: 'mole',
  minPlayers: 2,
  maxPlayers: 2,
  options: MOLE_OPTIONS,

  setup: (players, options) => moleDuelSetup(players, options),

  // Both tap at the same time, on the same meadow.
  currentPlayer: () => null,

  checkMove: moleDuelCheck,

  applyMove: (s, move, player) => moleDuelApply(s, move, player),

  result: moleDuelResult,

  participants: (s) => s.players,

  playerView: (s, viewer) => moleDuelView(s, viewer),

  // The next creature to come out or go down, or the end.
  deadline: (s) => {
    if (s.over) return null;
    const downs = s.holes.flatMap((c) => (c ? [c.downAt] : []));
    return Math.min(s.end, s.nextAt, ...downs);
  },

  expire: (s, now) => moleDuelAdvance(s, now),
};
