import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { randomInt } from '../random';

export const FIVEDICE_DICE = 5;
export const FIVEDICE_ROLLS = 3;

/** Boxes of the score sheet, in the order they are shown. */
export const FIVEDICE_UPPER = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'] as const;
export const FIVEDICE_LOWER = ['three-kind', 'four-kind', 'full', 'small', 'large', 'five', 'chance'] as const;
export const FIVEDICE_BOXES = [...FIVEDICE_UPPER, ...FIVEDICE_LOWER] as const;
export type FiveDiceBox = (typeof FIVEDICE_BOXES)[number];

/** Rounds of a game: one box filled per turn. */
export const FIVEDICE_ROUNDS = FIVEDICE_BOXES.length;

/** Fixed points (the numbers in the labels and the rules come from here). */
export const FIVEDICE_POINTS = {
  /** Upper section total that earns the bonus. */
  upperTarget: 63,
  upperBonus: 35,
  full: 25,
  small: 30,
  large: 40,
  five: 50,
  /** Every further five of a kind, once the 5 Dice box holds 50. */
  extraFive: 100,
} as const;

const counts = (dice: readonly number[]) => {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) c[d]++;
  return c;
};

const sum = (dice: readonly number[]) => dice.reduce((a, b) => a + b, 0);

/** Longest run of consecutive faces. */
function run(dice: readonly number[]) {
  const c = counts(dice);
  let best = 0;
  let cur = 0;
  for (let f = 1; f <= 6; f++) {
    cur = c[f] ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

export const fiveDiceIsFive = (dice: readonly number[]) =>
  dice.length === FIVEDICE_DICE && Math.max(...counts(dice)) === FIVEDICE_DICE;

/** Points the dice are worth in a box (0 when the combination isn't there). */
export function fiveDiceScore(box: FiveDiceBox, dice: readonly number[]): number {
  const c = counts(dice);
  const most = Math.max(...c);
  const upper = FIVEDICE_UPPER.indexOf(box as (typeof FIVEDICE_UPPER)[number]);
  if (upper >= 0) return c[upper + 1] * (upper + 1);
  switch (box) {
    case 'three-kind':
      return most >= 3 ? sum(dice) : 0;
    case 'four-kind':
      return most >= 4 ? sum(dice) : 0;
    case 'full':
      return c.includes(3) && c.includes(2) ? FIVEDICE_POINTS.full : 0;
    case 'small':
      return run(dice) >= 4 ? FIVEDICE_POINTS.small : 0;
    case 'large':
      return run(dice) >= 5 ? FIVEDICE_POINTS.large : 0;
    case 'five':
      return most >= 5 ? FIVEDICE_POINTS.five : 0;
    default:
      return sum(dice);
  }
}

/** A player's score sheet: null for the boxes still free. */
export type FiveDiceSheet = Record<FiveDiceBox, number | null>;

export const fiveDiceUpper = (sheet: FiveDiceSheet) => FIVEDICE_UPPER.reduce((a, b) => a + (sheet[b] ?? 0), 0);

export interface FiveDiceTotals {
  upper: number;
  bonus: number;
  lower: number;
  /** Points of the further fives (100 each). */
  extra: number;
  total: number;
}

export function fiveDiceTotals(sheet: FiveDiceSheet, extraFives: number): FiveDiceTotals {
  const upper = fiveDiceUpper(sheet);
  const bonus = upper >= FIVEDICE_POINTS.upperTarget ? FIVEDICE_POINTS.upperBonus : 0;
  const lower = FIVEDICE_LOWER.reduce((a, b) => a + (sheet[b] ?? 0), 0);
  const extra = extraFives * FIVEDICE_POINTS.extraFive;
  return { upper, bonus, lower, extra, total: upper + bonus + lower + extra };
}

const emptySheet = () => Object.fromEntries(FIVEDICE_BOXES.map((b) => [b, null])) as FiveDiceSheet;

/** Whether scoring these dice now earns the +100 of a further five. */
export const fiveDiceExtra = (sheet: FiveDiceSheet, dice: readonly number[]) =>
  fiveDiceIsFive(dice) && sheet.five === FIVEDICE_POINTS.five;

export interface FiveDiceState {
  players: PlayerId[];
  /** Seat in turn. */
  turn: number;
  /** The dice on the table (empty before the first roll of a turn). */
  dice: number[];
  /** Dice kept still in the last roll, by position (shown to everyone). */
  held: boolean[];
  /** Rolls made in this turn (0…3). */
  rolls: number;
  /** Rolls made in the whole game: changes with every roll, to animate the dice. */
  thrown: number;
  sheets: FiveDiceSheet[];
  /** Further fives scored by each player (100 points each). */
  extraFives: number[];
  /** The last box filled, to show it. */
  last: { player: number; box: FiveDiceBox; points: number; extra: boolean } | null;
  winners: number[] | null;
}

export type FiveDiceMove = { type: 'roll'; hold: number[] } | { type: 'score'; box: FiveDiceBox };

const rollDie = () => 1 + randomInt(6);

/** Boxes filled by a player: their round is this + 1. */
export const fiveDiceFilled = (sheet: FiveDiceSheet) => FIVEDICE_BOXES.filter((b) => sheet[b] !== null).length;

const fail = (error: string): MoveCheck<FiveDiceMove> => ({ ok: false, error });

export const fivedice: TurnBasedGame<FiveDiceState, FiveDiceMove> = {
  id: 'fivedice',
  minPlayers: 2,
  maxPlayers: 4,

  setup(players) {
    const list = players.slice(0, 4);
    return {
      players: list,
      turn: 0,
      dice: [],
      held: [],
      rolls: 0,
      thrown: 0,
      sheets: list.map(emptySheet),
      extraFives: list.map(() => 0),
      last: null,
      winners: null,
    };
  },

  currentPlayer: (s) => (s.winners ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as { type?: unknown; hold?: unknown; box?: unknown };
    if (m.type === 'roll') {
      if (s.rolls >= FIVEDICE_ROLLS) return fail(msg('Hai già fatto 3 lanci: scegli una casella'));
      const hold = m.hold ?? [];
      if (
        !Array.isArray(hold) ||
        new Set(hold).size !== hold.length ||
        !hold.every((i) => Number.isInteger(i) && i >= 0 && i < s.dice.length)
      ) {
        return fail(msg('Mossa non valida'));
      }
      if (hold.length === FIVEDICE_DICE) return fail(msg('Sblocca almeno un dado per lanciare'));
      return { ok: true, move: { type: 'roll', hold: [...(hold as number[])].sort() } };
    }
    if (m.type !== 'score' || !FIVEDICE_BOXES.includes(m.box as FiveDiceBox)) return fail(msg('Mossa non valida'));
    if (!s.rolls) return fail(msg('Prima lancia i dadi'));
    if (s.sheets[s.turn][m.box as FiveDiceBox] !== null) return fail(msg('Questa casella è già piena'));
    return { ok: true, move: { type: 'score', box: m.box as FiveDiceBox } };
  },

  applyMove(s, move) {
    if (move.type === 'roll') {
      const dice = Array.from({ length: FIVEDICE_DICE }, (_, i) => (move.hold.includes(i) ? s.dice[i] : rollDie()));
      const held = dice.map((_, i) => move.hold.includes(i));
      return { ...s, dice, held, rolls: s.rolls + 1, thrown: s.thrown + 1 };
    }
    const sheet = s.sheets[s.turn];
    const extra = fiveDiceExtra(sheet, s.dice);
    const points = fiveDiceScore(move.box, s.dice);
    const sheets = s.sheets.map((x, i) => (i === s.turn ? { ...x, [move.box]: points } : x));
    const extraFives = s.extraFives.map((n, i) => (i === s.turn && extra ? n + 1 : n));
    const next = {
      ...s,
      sheets,
      extraFives,
      turn: (s.turn + 1) % s.players.length,
      dice: [],
      held: [],
      rolls: 0,
      last: { player: s.turn, box: move.box, points, extra },
    };
    if (!sheets.every((x) => fiveDiceFilled(x) === FIVEDICE_ROUNDS)) return next;
    const totals = sheets.map((x, i) => fiveDiceTotals(x, extraFives[i]).total);
    const top = Math.max(...totals);
    const best = totals.flatMap((t, i) => (t === top ? [i] : []));
    return { ...next, turn: s.turn, winners: best.length === totals.length ? [] : best };
  },

  result: (s): GameResult | null => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,
};

/* Computer */

export type FiveDiceLevel = 'facile' | 'media' | 'difficile';

/** About what each box scores in a normal game: filling it with less is a loss. */
const PAR: Record<FiveDiceBox, number> = {
  ones: 2,
  twos: 5,
  threes: 8,
  fours: 11,
  fives: 14,
  sixes: 17,
  'three-kind': 15,
  'four-kind': 8,
  full: 15,
  small: 20,
  large: 15,
  five: 10,
  chance: 22,
};

/** How good it is to fill `box` with these dice now (points against the box's par). */
function worth(sheet: FiveDiceSheet, box: FiveDiceBox, dice: readonly number[]) {
  const points = fiveDiceScore(box, dice);
  const face = FIVEDICE_UPPER.indexOf(box as (typeof FIVEDICE_UPPER)[number]) + 1;
  // Three of a face in the upper section keeps the bonus on track.
  const bonus = face && fiveDiceUpper(sheet) < FIVEDICE_POINTS.upperTarget && points >= 3 * face ? 6 : 0;
  return points - PAR[box] + bonus;
}

const freeBoxes = (sheet: FiveDiceSheet) => FIVEDICE_BOXES.filter((b) => sheet[b] === null);

function bestBox(sheet: FiveDiceSheet, dice: readonly number[]) {
  let best = { box: freeBoxes(sheet)[0], value: -Infinity };
  for (const box of freeBoxes(sheet)) {
    const value = worth(sheet, box, dice);
    if (value > best.value) best = { box, value };
  }
  return best;
}

/** Most common face (the highest on a tie): the easy level keeps those. */
function easyHold(dice: readonly number[]) {
  const c = counts(dice);
  let face = 6;
  for (let f = 6; f >= 1; f--) if (c[f] > c[face]) face = f;
  return dice.flatMap((d, i) => (d === face ? [i] : []));
}

const SAMPLES: Record<FiveDiceLevel, number> = { facile: 0, media: 8, difficile: 120 };

/**
 * Computer move. The easy level keeps its most common face and scores the
 * box with the most points now; the others try every set of dice to keep, roll the
 * rest many times in their head and keep the set whose rolls end best.
 */
export function fiveDiceCpuMove(s: FiveDiceState, level: FiveDiceLevel = 'media'): FiveDiceMove {
  const sheet = s.sheets[s.turn];
  if (s.rolls === 0) return { type: 'roll', hold: [] };
  if (level === 'facile') {
    // The box with the most points right now, whatever it costs later.
    const free = freeBoxes(sheet);
    const box = free.reduce((a, b) => (fiveDiceScore(b, s.dice) > fiveDiceScore(a, s.dice) ? b : a));
    const hold = easyHold(s.dice);
    if (s.rolls < FIVEDICE_ROLLS && fiveDiceScore(box, s.dice) < 25 && hold.length < FIVEDICE_DICE)
      return { type: 'roll', hold };
    return { type: 'score', box };
  }
  const now = bestBox(sheet, s.dice);
  if (s.rolls >= FIVEDICE_ROLLS) return { type: 'score', box: now.box };
  const samples = SAMPLES[level];
  let best = { hold: [] as number[], value: now.value };
  let stay = true;
  for (let mask = 0; mask < (1 << FIVEDICE_DICE) - 1; mask++) {
    const hold = s.dice.flatMap((_, i) => (mask & (1 << i) ? [i] : []));
    let total = 0;
    for (let k = 0; k < samples; k++) {
      const dice = s.dice.map((d, i) => (mask & (1 << i) ? d : rollDie()));
      total += bestBox(sheet, dice).value;
    }
    const value = total / samples;
    if (value > best.value) {
      best = { hold, value };
      stay = false;
    }
  }
  return stay ? { type: 'score', box: now.box } : { type: 'roll', hold: best.hold };
}
