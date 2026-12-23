import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { randomInt } from '../random';

export type FarkleMode = 'quick' | 'classic';
export type FarkleTimer = 'none' | 'turn20' | 'turn40';
/** "basic": no straight, three pairs or two triplets. */
export type FarkleComboSet = 'all' | 'basic';

export const FARKLE_DICE = 6;
/**
 * Points to reach, and the minimum to bank in one turn before scoring at all
 * (500: the error message says it).
 */
export const FARKLE_MODES: Record<FarkleMode, { target: number; entry: number }> = {
  quick: { target: 4000, entry: 0 },
  classic: { target: 10000, entry: 500 },
};
/** Seconds for each decision after a roll (and for the roll itself). */
export const FARKLE_TURN_SECONDS: Record<'turn20' | 'turn40', number> = { turn20: 20, turn40: 40 };

// The numbers in the labels are the constants above (checked by the tests).
export const FARKLE_OPTIONS: readonly GameOption[] = [
  {
    id: 'mode',
    label: msg('Modalità'),
    default: 'quick',
    choices: [
      { value: 'quick', label: msg('Rapida: 4.000 punti') },
      { value: 'classic', label: msg('Classica: 10.000 punti, ingresso a 500') },
    ],
  },
  {
    id: 'combos',
    label: msg('Combinazioni'),
    default: 'all',
    choices: [
      { value: 'all', label: msg('Tutte') },
      { value: 'basic', label: msg('Essenziali: senza scala, tre coppie e due tris') },
    ],
  },
  {
    id: 'timer',
    label: msg('Tempo'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('Senza limiti') },
      { value: 'turn20', label: msg('A tempo: 20 secondi per ogni lancio') },
      { value: 'turn40', label: msg('A tempo: 40 secondi per ogni lancio') },
    ],
  },
];

/** Rows of the scoring table, in the order they are shown. */
export const FARKLE_COMBOS = [
  'one',
  'five',
  'three',
  'four',
  'five-kind',
  'six-kind',
  'straight',
  'three-pairs',
  'two-triplets',
] as const;
export type FarkleCombo = (typeof FARKLE_COMBOS)[number];

/** Combinations of six dice, left out of the basic set. */
const SPECIAL_COMBOS: readonly FarkleCombo[] = ['straight', 'three-pairs', 'two-triplets'];

/** Rows of the scoring table in a set. */
export const farkleComboRows = (set: FarkleComboSet = 'all') =>
  FARKLE_COMBOS.filter((k) => set === 'all' || !SPECIAL_COMBOS.includes(k));

/** Fixed points of each combination (three of a kind depends on the face). */
export const FARKLE_POINTS = {
  one: 100,
  five: 50,
  threeOnes: 1000,
  /** Three of a kind of 2…6: the face × 100. */
  threeFactor: 100,
  four: 1000,
  fiveKind: 2000,
  sixKind: 3000,
  straight: 1500,
  threePairs: 1500,
  twoTriplets: 2500,
} as const;

export interface FarklePart {
  combo: FarkleCombo;
  dice: number[];
  points: number;
}

export interface FarkleScore {
  points: number;
  parts: FarklePart[];
}

const counts = (dice: readonly number[]) => {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) c[d]++;
  return c;
};

const threeOf = (face: number) => (face === 1 ? FARKLE_POINTS.threeOnes : face * FARKLE_POINTS.threeFactor);
const KIND: Record<number, { combo: FarkleCombo; points: (face: number) => number }> = {
  3: { combo: 'three', points: threeOf },
  4: { combo: 'four', points: () => FARKLE_POINTS.four },
  5: { combo: 'five-kind', points: () => FARKLE_POINTS.fiveKind },
  6: { combo: 'six-kind', points: () => FARKLE_POINTS.sixKind },
};

/** Best way to score `n` dice showing `face`, all of them used; null if some can't score. */
function scoreFace(face: number, n: number): FarkleScore | null {
  const single = face === 1 ? FARKLE_POINTS.one : face === 5 ? FARKLE_POINTS.five : 0;
  let best: FarkleScore | null = null;
  for (let k = n; k >= 0; k--) {
    if (k > 0 && k < 3) continue;
    const rest = n - k;
    if (rest > 0 && !single) continue;
    const parts: FarklePart[] = [];
    if (k) parts.push({ combo: KIND[k].combo, dice: Array(k).fill(face), points: KIND[k].points(face) });
    for (let i = 0; i < rest; i++) parts.push({ combo: face === 1 ? 'one' : 'five', dice: [face], points: single });
    const points = parts.reduce((a, p) => a + p.points, 0);
    if (!best || points > best.points) best = { points, parts };
  }
  return best;
}

/**
 * Points of a group of dice set aside together, using every die in the best
 * way; null if any die doesn't score (or the group is empty).
 */
export function farkleScore(dice: readonly number[], set: FarkleComboSet = 'all'): FarkleScore | null {
  if (!dice.length) return null;
  const c = counts(dice);
  let best: FarkleScore | null = { points: 0, parts: [] };
  for (let face = 1; face <= 6 && best; face++) {
    if (!c[face]) continue;
    const s = scoreFace(face, c[face]);
    best = s && { points: best.points + s.points, parts: [...best.parts, ...s.parts] };
  }
  if (set === 'all' && dice.length === FARKLE_DICE) {
    const sorted = [...dice].sort();
    const shape = c.slice(1).filter(Boolean).sort().join('');
    const whole = (combo: FarkleCombo, points: number) => {
      if (!best || points > best.points) best = { points, parts: [{ combo, dice: sorted, points }] };
    };
    if (shape === '111111') whole('straight', FARKLE_POINTS.straight);
    if (shape === '222') whole('three-pairs', FARKLE_POINTS.threePairs);
    if (shape === '33') whole('two-triplets', FARKLE_POINTS.twoTriplets);
  }
  return best;
}

/** Combinations that can be made with some of `dice` (to light up the table). */
export function farkleCombos(dice: readonly number[], set: FarkleComboSet = 'all'): FarkleCombo[] {
  const c = counts(dice);
  const most = Math.max(...c);
  const shape = c.slice(1).filter(Boolean).sort().join('');
  const six = dice.length === FARKLE_DICE;
  const found: Record<FarkleCombo, boolean> = {
    one: c[1] > 0,
    five: c[5] > 0,
    three: most >= 3,
    four: most >= 4,
    'five-kind': most >= 5,
    'six-kind': most >= 6,
    straight: six && shape === '111111',
    'three-pairs': six && shape === '222',
    'two-triplets': six && shape === '33',
  };
  return farkleComboRows(set).filter((k) => found[k]);
}

/** A roll with nothing that scores. */
export const farkleIsFarkle = (dice: readonly number[], set?: FarkleComboSet) => farkleCombos(dice, set).length === 0;

/** Every group of dice (positions in `dice`) that can be set aside, with its points. */
export function farkleSelections(dice: readonly number[], set?: FarkleComboSet): { picks: number[]; points: number }[] {
  const out: { picks: number[]; points: number }[] = [];
  for (let mask = 1; mask < 1 << dice.length; mask++) {
    const picks = dice.map((_, i) => i).filter((i) => mask & (1 << i));
    const s = farkleScore(
      picks.map((i) => dice[i]),
      set,
    );
    if (s) out.push({ picks, points: s.points });
  }
  return out;
}

export type FarkleEvent = 'farkle' | 'bank' | 'hot-dice' | 'timeout';

export interface FarkleState {
  players: PlayerId[];
  mode: FarkleMode;
  target: number;
  entry: number;
  timer: FarkleTimer;
  /** Missing in games saved before the option existed: all. */
  combos?: FarkleComboSet;
  /** Points banked by each player. */
  banked: number[];
  turn: number;
  /** Dice on the table: the last roll (after a farkle, until the next player rolls). */
  dice: number[];
  /** "roll": the current player must roll; "pick": they choose the dice to set aside. */
  phase: 'roll' | 'pick';
  /** Groups set aside this turn, with their points. */
  kept: { dice: number[]; points: number }[];
  /** Points collected this turn, not banked yet. */
  turnPoints: number;
  /** Rolls made: changes with every roll, to animate the dice. */
  rolls: number;
  /**
   * What just happened, to show it: `at` is the roll it belongs to, so a
   * notice can be hidden once the dice are rolled again.
   */
  last: { player: number; event: FarkleEvent; points: number; at: number } | null;
  /** Who reached the target first: everyone else plays one last turn. */
  finalBy: number | null;
  winners: number[] | null;
  /** When the current decision times out (ms since the epoch). */
  deadline: number | null;
}

export type FarkleMove = { type: 'roll' } | { type: 'keep'; picks: number[]; then: 'roll' | 'bank' };

const rollDice = (n: number) => Array.from({ length: n }, () => 1 + randomInt(6));

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const deadlineFor = (timer: FarkleTimer, now: number) =>
  timer === 'none' ? null : now + FARKLE_TURN_SECONDS[timer] * 1000;

/** Whether the current player may bank `points` in total this turn. */
export const farkleCanBank = (s: Pick<FarkleState, 'banked' | 'entry' | 'turn'>, points: number) =>
  points > 0 && (s.banked[s.turn] > 0 || points >= s.entry);

/** The turn passes (or the game ends after the last round). */
function endTurn(s: FarkleState, now: number): FarkleState {
  const next = (s.turn + 1) % s.players.length;
  const base = { ...s, kept: [], turnPoints: 0, phase: 'roll' as const, deadline: deadlineFor(s.timer, now) };
  if (s.finalBy !== null && next === s.finalBy) {
    const top = Math.max(...s.banked);
    const best = s.banked.flatMap((b, i) => (b === top ? [i] : []));
    return { ...base, winners: best.length === s.players.length ? [] : best, deadline: null };
  }
  return { ...base, turn: next };
}

/** Rolls `n` dice for the current player: a farkle ends the turn. */
function roll(s: FarkleState, n: number, now: number, hot: boolean): FarkleState {
  const dice = rollDice(n);
  const rolled = { ...s, dice, rolls: s.rolls + 1 };
  if (farkleIsFarkle(dice, s.combos))
    return endTurn(
      { ...rolled, last: { player: s.turn, event: 'farkle', points: s.turnPoints, at: rolled.rolls } },
      now,
    );
  return {
    ...rolled,
    phase: 'pick',
    last: hot ? { player: s.turn, event: 'hot-dice', points: s.turnPoints, at: rolled.rolls } : s.last,
    deadline: deadlineFor(s.timer, now),
  };
}

function bank(s: FarkleState, now: number, event: FarkleEvent): FarkleState {
  const banked = s.banked.map((b, i) => (i === s.turn ? b + s.turnPoints : b));
  const finalBy = s.finalBy ?? (banked[s.turn] >= s.target ? s.turn : null);
  return endTurn({ ...s, banked, finalBy, last: { player: s.turn, event, points: s.turnPoints, at: s.rolls } }, now);
}

function keep(
  s: FarkleState,
  picks: number[],
  then: 'roll' | 'bank',
  now: number,
  event: FarkleEvent = 'bank',
): FarkleState {
  const chosen = picks.map((i) => s.dice[i]);
  const points = farkleScore(chosen, s.combos)!.points;
  const rest = s.dice.filter((_, i) => !picks.includes(i));
  const kept = { ...s, dice: rest, kept: [...s.kept, { dice: chosen, points }], turnPoints: s.turnPoints + points };
  if (then === 'bank') return bank(kept, now, event);
  // Hot Dice: all six dice scored, so they are all rolled again.
  return rest.length ? roll(kept, rest.length, now, false) : roll(kept, FARKLE_DICE, now, true);
}

const fail = (error: string): MoveCheck<FarkleMove> => ({ ok: false, error });

export const farkle: TurnBasedGame<FarkleState, FarkleMove> = {
  id: 'farkle',
  minPlayers: 2,
  maxPlayers: 4,
  options: FARKLE_OPTIONS,

  setup(players, options?: GameOptions) {
    const mode = pick<FarkleMode>(options?.mode, ['quick', 'classic'], 'quick');
    const timer = pick<FarkleTimer>(options?.timer, ['none', 'turn20', 'turn40'], 'none');
    const combos = pick<FarkleComboSet>(options?.combos, ['all', 'basic'], 'all');
    const list = players.slice(0, 4);
    return {
      players: list,
      mode,
      ...FARKLE_MODES[mode],
      timer,
      combos,
      banked: list.map(() => 0),
      turn: 0,
      dice: [],
      phase: 'roll',
      kept: [],
      turnPoints: 0,
      rolls: 0,
      last: null,
      finalBy: null,
      winners: null,
      deadline: deadlineFor(timer, Date.now()),
    };
  },

  currentPlayer: (s) => (s.winners ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as { type?: unknown; picks?: unknown; then?: unknown };
    if (m.type === 'roll') {
      if (s.phase !== 'roll') return fail(msg('Prima metti da parte dei dadi'));
      return { ok: true, move: { type: 'roll' } };
    }
    if (m.type !== 'keep' || (m.then !== 'roll' && m.then !== 'bank')) return fail(msg('Mossa non valida'));
    if (s.phase !== 'pick') return fail(msg('Prima tira i dadi'));
    const picks = m.picks;
    if (
      !Array.isArray(picks) ||
      !picks.length ||
      new Set(picks).size !== picks.length ||
      !picks.every((i) => Number.isInteger(i) && i >= 0 && i < s.dice.length)
    ) {
      return fail(msg('Scegli almeno un dado'));
    }
    const score = farkleScore(
      picks.map((i) => s.dice[i as number]),
      s.combos,
    );
    if (!score) return fail(msg('Ogni dado messo da parte deve fare punti'));
    if (m.then === 'bank' && !farkleCanBank(s, s.turnPoints + score.points)) {
      return fail(msg('Per entrare in gioco servono almeno 500 punti in un turno'));
    }
    return { ok: true, move: { type: 'keep', picks: picks as number[], then: m.then } };
  },

  applyMove(s, move) {
    const now = Date.now();
    if (move.type === 'roll') return roll({ ...s, kept: [], turnPoints: 0 }, FARKLE_DICE, now, false);
    return keep(s, move.picks, move.then, now);
  },

  result: (s): GameResult | null => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s) => farkleView(s),

  deadline: (s) => (s.winners ? null : s.deadline),

  expire(s, now) {
    if (s.winners || s.deadline === null || s.deadline > now) return s;
    if (s.phase === 'roll') return roll({ ...s, kept: [], turnPoints: 0 }, FARKLE_DICE, now, false);
    // Out of time while choosing: the best dice are set aside and banked, if allowed.
    const best = farkleSelections(s.dice, s.combos).sort((a, b) => b.points - a.points)[0];
    if (farkleCanBank(s, s.turnPoints + best.points)) return keep(s, best.picks, 'bank', now, 'timeout');
    return endTurn({ ...s, last: { player: s.turn, event: 'timeout', points: 0, at: s.rolls } }, now);
  },
};

export interface FarkleView extends FarkleState {
  /** Time left for the current decision (ms). */
  turnLeft: number | null;
}

/** The state with the time left, as of `now` (everything else is public). */
export function farkleView(s: FarkleState, now = Date.now()): FarkleView {
  return { ...s, turnLeft: !s.winners && s.deadline !== null ? Math.max(0, s.deadline - now) : null };
}

/* Computer */

export type FarkleLevel = 'facile' | 'media' | 'difficile';

/** Rough value of rolling again with this many dice (0 = Hot Dice, all six). */
const DICE_VALUE = [400, 25, 60, 110, 180, 270, 400];
/** Turn points from which the computer banks, by the dice it would roll again. */
const BANK_AT: Record<FarkleLevel, number[]> = {
  facile: [Infinity, 300, 300, 300, 300, 400, Infinity],
  media: [Infinity, 300, 300, 400, 600, 1500, Infinity],
  difficile: [Infinity, 250, 300, 400, 800, 2000, Infinity],
};

/**
 * Computer move: rolls if it must; otherwise sets aside the dice (the easy
 * level all the ones it can, the others keeping more dice to roll) and banks
 * when the turn points are worth more than the risk.
 */
export function farkleCpuMove(s: FarkleState, level: FarkleLevel = 'media'): FarkleMove {
  if (s.phase === 'roll') return { type: 'roll' };
  const options = farkleSelections(s.dice, s.combos).map((o) => {
    const left = s.dice.length - o.picks.length;
    const value = level === 'facile' ? o.points * 10 + o.picks.length : o.points + DICE_VALUE[left];
    return { ...o, left, value: value + Math.random() };
  });
  options.sort((a, b) => b.value - a.value);
  const choice = options[0];
  const total = s.turnPoints + choice.points;
  const mine = s.banked[s.turn] + total;
  const rivals = Math.max(...s.banked.filter((_, i) => i !== s.turn));
  let bankNow = choice.left > 0 && total >= BANK_AT[level][choice.left];
  if (mine >= s.target) bankNow = true;
  // In the last round, only a score above the leader is worth banking.
  if (s.finalBy !== null && mine <= rivals) bankNow = false;
  if (!farkleCanBank(s, total)) bankNow = false;
  return { type: 'keep', picks: choice.picks, then: bankNow ? 'bank' : 'roll' };
}
