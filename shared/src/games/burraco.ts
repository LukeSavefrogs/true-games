import { msg } from '../i18n';
import type { GameOption, GameOptions, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { shuffle } from '../random';
import { withEarlyEnd, type EarlyEndMove, type EarlyEndState } from './earlyEnd';

/**
 * Burraco (Italian rules): two French decks with 4 jokers, 11 cards each and
 * two "pozzetti" of 11 cards. Draw from the deck or take the whole discard
 * pile, lay down sequences and groups, then discard. Whoever runs out of
 * cards takes a pozzetto; a team that took it and has a burraco (a meld of 7
 * or more cards) can close. Hands go on until a team reaches the target.
 *
 * In 3 the pozzetti have 18 and 11 cards: everyone plays alone until the
 * first one takes the 18, then the other two play as a pair (with the 11) and
 * split their points. From a hand where someone has 1000 points there are
 * three pozzetti of 11 and everyone plays alone to the end.
 *
 * Computer players fill the empty seats (1 against 1 alone, 3 or 2 against 2
 * with fewer players): the rules play their moves through `deadline`
 * and `expire`, so the server and the local game run them the same way.
 * Games with a computer player award no points.
 */

export const BURRACO_HAND = 11;
export const BURRACO_POZZETTO = 11;
/** In 3, the pozzetto of whoever gets there first and then plays alone. */
export const BURRACO_POZZETTO_ALONE = 18;
/** In 3, from this score on everyone plays alone, with three pozzetti of 11. */
export const BURRACO_ALL_ALONE = 1000;
export const BURRACO_MIN_MELD = 3;
export const BURRACO_BURRACO = 7;
/** The hand ends when the deck is down to this many cards. */
export const BURRACO_DECK_END = 2;
export const BURRACO_CLEAN = 200;
export const BURRACO_DIRTY = 100;
export const BURRACO_CLOSE = 100;
/** Penalty for a team that never took its pozzetto. */
export const BURRACO_NO_POZZETTO = 100;
export const BURRACO_TARGETS = { quick: 1005, classic: 1505, long: 2005 } as const;
export const BURRACO_TURN_SECONDS = { turn60: 60, turn90: 90, turn120: 120 } as const;
/** Pause of a computer player before each step of its turn. */
export const BURRACO_CPU_MS = 1600;
/** Longer pause before a computer player's first step, to follow the turn change. */
export const BURRACO_CPU_FIRST_MS = 2500;
/** How long the scores of a hand stay on screen before the next one. */
export const BURRACO_SUMMARY_MS = 25_000;

export type BurracoTarget = keyof typeof BURRACO_TARGETS;
export type BurracoTimer = 'none' | keyof typeof BURRACO_TURN_SECONDS;
export type BurracoFormat = '1v1' | '3' | '2v2';

/** Ranks: 0 = joker, 1 = ace, 2 = "pinella", 11 = J, 12 = Q, 13 = K. */
export interface BurracoCard {
  id: number;
  rank: number;
  /** 0 hearts, 1 diamonds, 2 spades, 3 clubs; null for jokers. */
  suit: number | null;
}

export type BurracoMeldKind = 'seq' | 'group';

export interface BurracoMeld {
  id: number;
  team: number;
  kind: BurracoMeldKind;
  /** Cards in order (sequences from low to high), wild card in its place. */
  cards: BurracoCard[];
  /** Id of the card used as a wild card (joker or out of place 2), if any. */
  wild: number | null;
}

export type BurracoMove =
  | { type: 'draw' }
  | { type: 'pickup' }
  | { type: 'meld'; cards: number[] }
  | { type: 'attach'; meld: number; cards: number[] }
  | { type: 'discard'; card: number }
  | { type: 'next' };

export type BurracoEvent =
  | { kind: 'draw'; seat: number }
  | { kind: 'pickup'; seat: number; count: number }
  | { kind: 'meld'; seat: number; meld: number }
  | { kind: 'attach'; seat: number; meld: number; count: number }
  | { kind: 'discard'; seat: number; card: BurracoCard; pozzetto: boolean; alone?: boolean }
  | { kind: 'pozzetto'; seat: number; flying: boolean; alone?: boolean }
  | { kind: 'close'; seat: number }
  | { kind: 'deckEnd' }
  | { kind: 'deal' };

/** Points of one team in a hand. */
export interface BurracoHandScore {
  /** Seats of the team. */
  seats: number[];
  /** Value of the cards laid on the table. */
  table: number;
  /** Bonuses of the burracos. */
  burracos: number;
  clean: number;
  dirty: number;
  close: number;
  /** Value of the cards left in hand (negative). */
  hand: number;
  /** -100 if the team never took its pozzetto. */
  pozzetto: number;
  total: number;
  /** Points added to each player's score: in 3, a pair splits its total (rounded up to 10). */
  each: number;
}

export interface BurracoState extends EarlyEndState {
  /** Seats in turn order, computer players included; in 2 against 2, seats 0 and 2 are a team. */
  seats: PlayerId[];
  /**
   * Team of each seat in this hand: seat % 2 in 2 against 2, the seat itself
   * otherwise; in 3 the pair takes the team of its first seat.
   */
  sides: number[];
  /** In 3: in this hand everyone plays alone to the end (three pozzetti of 11). */
  allAlone: boolean;
  cpu: boolean[];
  target: number;
  timer: BurracoTimer;
  format: BurracoFormat;
  hands: BurracoCard[][];
  deck: BurracoCard[];
  discard: BurracoCard[];
  /** Pozzetti not taken yet. */
  pozzetti: BurracoCard[][];
  /** By team: it took its pozzetto in this hand. */
  took: boolean[];
  melds: BurracoMeld[];
  turn: number;
  phase: 'draw' | 'play' | 'summary' | 'over';
  dealer: number;
  /** Hands played, from 1. */
  round: number;
  /** Total points by team (by player in 3). */
  scores: number[];
  /** Points of the last hand, by team. */
  lastHand: BurracoHandScore[] | null;
  /** Seat that closed the last hand (null: the deck ran out). */
  closedBy: number | null;
  last: BurracoEvent | null;
  /** Counter of moves, to tell updates apart. */
  seq: number;
  /** When the last move was played (ms since the epoch). */
  stepAt: number;
  /** Time limit of the current human turn, null without timer. */
  turnEnds: number | null;
  /** Card taken from the discards as a single card: it can't be discarded at once. */
  pickedSingle: number | null;
  nextMeld: number;
  winners: PlayerId[] | null;
}

export const BURRACO_OPTIONS: readonly GameOption[] = [
  {
    id: 'format',
    label: msg('Format'),
    default: '1v1',
    choices: [
      { value: '1v1', label: msg('1 vs 1') },
      { value: '3', label: msg('In 3 (2 vs 1)') },
      { value: '2v2', label: msg('2 vs 2 (in pairs)') },
    ],
  },
  {
    id: 'pairing',
    label: msg('With 2 players'),
    description: msg('Empty seats go to the computer: games with the computer award no points.'),
    default: 'together',
    choices: [
      { value: 'together', label: msg('Together against the computer') },
      { value: 'against', label: msg('Opponents, each with the computer') },
    ],
    shownIf: (v) => v.format === '2v2',
  },
  {
    id: 'target',
    label: msg('Target'),
    default: 'classic',
    choices: [
      { value: 'quick', label: msg('Quick (1005 points)') },
      { value: 'classic', label: msg('Classic (1505 points)') },
      { value: 'long', label: msg('Long (2005 points)') },
    ],
  },
  {
    id: 'timer',
    label: msg('Time per turn'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('No limits') },
      { value: 'turn60', label: msg('60 seconds') },
      { value: 'turn90', label: msg('90 seconds') },
      { value: 'turn120', label: msg('2 minutes') },
    ],
  },
];

/* ---------- Cards ---------- */

/** 108 cards: two decks of 52 and 4 jokers. */
export function burracoDeck(): BurracoCard[] {
  const cards: BurracoCard[] = [];
  let id = 0;
  for (let d = 0; d < 2; d++) {
    for (let suit = 0; suit < 4; suit++) for (let rank = 1; rank <= 13; rank++) cards.push({ id: id++, rank, suit });
    for (let j = 0; j < 2; j++) cards.push({ id: id++, rank: 0, suit: null });
  }
  return cards;
}

/** Jokers and 2s ("pinelle") can stand for any card. */
export const burracoIsWild = (c: BurracoCard) => c.rank === 0 || c.rank === 2;

/** Points of a card: joker 30, pinella 20, ace 15, 8 to K 10, 3 to 7 5. */
export function burracoValue(c: BurracoCard): number {
  if (c.rank === 0) return 30;
  if (c.rank === 2) return 20;
  if (c.rank === 1) return 15;
  return c.rank >= 8 ? 10 : 5;
}

/* ---------- Melds ---------- */

interface Arranged {
  kind: BurracoMeldKind;
  cards: BurracoCard[];
  wild: number | null;
}

/** Sequence of one suit (ace low or high), with at most one wild card. */
function arrangeSeq(cards: BurracoCard[]): Arranged | null {
  if (cards.length < BURRACO_MIN_MELD || cards.length > 14) return null;
  const jokers = cards.filter((c) => c.rank === 0);
  if (jokers.length > 1) return null;
  // A joker is always the wild card; otherwise try without one first (a 2 in its place is natural).
  const choices: (BurracoCard | null)[] = jokers.length ? jokers : [null, ...cards.filter((c) => c.rank === 2)];
  for (const wild of choices) {
    const rest = cards.filter((c) => c !== wild);
    if (rest.some((c) => c.rank === 0) || new Set(rest.map((c) => c.suit)).size !== 1) continue;
    const aces = rest.filter((c) => c.rank === 1);
    if (aces.length > 2) continue;
    // With two aces one is low and one high; with one, try it low and then high.
    const highs = aces.length === 2 ? [[aces[1]]] : aces.length === 1 ? [[], [aces[0]]] : [[]];
    for (const high of highs) {
      const rankOf = (c: BurracoCard) => (high.includes(c) ? 14 : c.rank);
      const sorted = [...rest].sort((a, b) => rankOf(a) - rankOf(b));
      const ranks = sorted.map(rankOf);
      if (new Set(ranks).size !== ranks.length) continue;
      const min = ranks[0];
      const max = ranks[ranks.length - 1];
      const gaps = max - min + 1 - ranks.length;
      if (!wild) {
        if (gaps === 0) return { kind: 'seq', cards: sorted, wild: null };
        continue;
      }
      if (gaps === 1) {
        const at = ranks.findIndex((r, i) => i > 0 && r - ranks[i - 1] === 2);
        return { kind: 'seq', cards: [...sorted.slice(0, at), wild, ...sorted.slice(at)], wild: wild.id };
      }
      if (gaps === 0 && max < 14) return { kind: 'seq', cards: [...sorted, wild], wild: wild.id };
      if (gaps === 0 && min > 1) return { kind: 'seq', cards: [wild, ...sorted], wild: wild.id };
    }
  }
  return null;
}

/** Cards of the same rank (not 2s), any suit, with at most one wild card. */
function arrangeGroup(cards: BurracoCard[]): Arranged | null {
  if (cards.length < BURRACO_MIN_MELD) return null;
  const wilds = cards.filter(burracoIsWild);
  if (wilds.length > 1) return null;
  const naturals = cards.filter((c) => !burracoIsWild(c));
  if (new Set(naturals.map((c) => c.rank)).size !== 1) return null;
  const sorted = [...naturals].sort((a, b) => a.suit! - b.suit!);
  return { kind: 'group', cards: [...sorted, ...wilds], wild: wilds[0]?.id ?? null };
}

/** The meld these cards make (of `kind` if given), or null if they make none. */
export function burracoArrange(cards: BurracoCard[], kind?: BurracoMeldKind): Arranged | null {
  if (kind !== 'group') {
    const seq = arrangeSeq(cards);
    if (seq) return seq;
  }
  return kind === 'seq' ? null : arrangeGroup(cards);
}

export const burracoIsBurraco = (m: BurracoMeld) => m.cards.length >= BURRACO_BURRACO;
/** A burraco with no wild card ("pulito"). */
export const burracoIsClean = (m: BurracoMeld) => burracoIsBurraco(m) && m.wild === null;

/* ---------- Seats ---------- */

/** Number of scores: 2 teams in 2 against 2, one per player otherwise. */
export const burracoTeams = (s: Pick<BurracoState, 'seats'>) => (s.seats.length === 4 ? 2 : s.seats.length);
/** Team of a seat in the current hand (in 3 it changes when a pair forms). */
export const burracoTeamOf = (s: Pick<BurracoState, 'sides'>, seat: number) => s.sides[seat];
/** Index of a seat's total in `scores`. */
const scoreOf = (s: Pick<BurracoState, 'seats'>, seat: number) => seat % burracoTeams(s);
/** Teams in play in this hand, in order. */
export const burracoSides = (s: Pick<BurracoState, 'sides'>) => [...new Set(s.sides)].sort((a, b) => a - b);
const startSides = (n: number) => Array.from({ length: n }, (_, seat) => (n === 4 ? seat % 2 : seat));

/** Seats for the chosen format, filling the empty ones with computer players. */
function seatPlayers(
  players: PlayerId[],
  format: BurracoFormat,
  pairing: string,
): { seats: PlayerId[]; cpu: boolean[] } {
  let n = 0;
  const bot = () => `cpu${++n}`;
  let seats: PlayerId[];
  if (format === '1v1') {
    if (players.length > 2) throw new Error(msg('1 vs 1 is for 2 players: choose 2 vs 2'));
    seats = players.length === 2 ? players : [players[0], bot()];
  } else if (format === '3') {
    if (players.length > 3) throw new Error(msg('The 3-player format takes at most 3 players: choose 2 vs 2'));
    seats = [...players];
    while (seats.length < 3) seats.push(bot());
  } else if (players.length === 4) {
    seats = players;
  } else if (players.length === 3) {
    seats = [...players, bot()];
  } else if (players.length === 2) {
    const [a, b] = players;
    seats = pairing === 'against' ? [a, b, bot(), bot()] : [a, bot(), b, bot()];
  } else {
    seats = [players[0], bot(), bot(), bot()];
  }
  return { seats, cpu: seats.map((id) => !players.includes(id)) };
}

/* ---------- Game flow ---------- */

function deal(s: BurracoState, now: number): BurracoState {
  const deck = shuffle(burracoDeck());
  const n = s.seats.length;
  const hands = s.seats.map(() => deck.splice(0, BURRACO_HAND));
  const allAlone = n === 3 && Math.max(...s.scores) >= BURRACO_ALL_ALONE;
  const sizes =
    n !== 3
      ? [BURRACO_POZZETTO, BURRACO_POZZETTO]
      : allAlone
        ? [BURRACO_POZZETTO, BURRACO_POZZETTO, BURRACO_POZZETTO]
        : [BURRACO_POZZETTO_ALONE, BURRACO_POZZETTO];
  const pozzetti = sizes.map((size) => deck.splice(0, size));
  const discard = deck.splice(0, 1);
  const turn = (s.dealer + 1) % n;
  return {
    ...s,
    sides: startSides(n),
    allAlone,
    hands,
    deck,
    discard,
    pozzetti,
    took: Array.from({ length: burracoTeams(s) }, () => false),
    melds: [],
    turn,
    phase: 'draw',
    closedBy: null,
    last: { kind: 'deal' },
    stepAt: now,
    turnEnds: turnLimit(s, turn, now),
    pickedSingle: null,
  };
}

function turnLimit(s: Pick<BurracoState, 'timer' | 'cpu'>, turn: number, now: number): number | null {
  return s.timer === 'none' || s.cpu[turn] ? null : now + BURRACO_TURN_SECONDS[s.timer] * 1000;
}

const teamHasBurraco = (s: BurracoState, team: number) => s.melds.some((m) => m.team === team && burracoIsBurraco(m));

/** A pair in 3 splits its points: rounded up to 10, then halved. */
const half = (total: number) => (Math.ceil(total / 10) * 10) / 2;

/** Points of each team at the end of a hand. */
export function burracoScoreHand(
  s: Pick<BurracoState, 'seats' | 'sides' | 'melds' | 'hands' | 'took' | 'closedBy'>,
): BurracoHandScore[] {
  return burracoSides(s).map((team) => {
    const seats = s.seats.flatMap((_, seat) => (s.sides[seat] === team ? [seat] : []));
    const melds = s.melds.filter((m) => m.team === team);
    const table = melds.reduce((sum, m) => sum + m.cards.reduce((a, c) => a + burracoValue(c), 0), 0);
    const clean = melds.filter(burracoIsClean).length;
    const dirty = melds.filter((m) => burracoIsBurraco(m) && !burracoIsClean(m)).length;
    const burracos = clean * BURRACO_CLEAN + dirty * BURRACO_DIRTY;
    const close = s.closedBy !== null && burracoTeamOf(s, s.closedBy) === team ? BURRACO_CLOSE : 0;
    const hand =
      0 -
      s.hands
        .filter((_, seat) => burracoTeamOf(s, seat) === team)
        .reduce((sum, h) => sum + h.reduce((a, c) => a + burracoValue(c), 0), 0);
    const pozzetto = s.took[team] ? 0 : -BURRACO_NO_POZZETTO;
    const total = table + burracos + close + hand + pozzetto;
    const each = s.seats.length === 3 && seats.length === 2 ? half(total) : total;
    return { seats, table, burracos, clean, dirty, close, hand, pozzetto, total, each };
  });
}

/** Ends the hand: scores it, then the game ends or waits for the next hand. */
function endHand(s: BurracoState, closedBy: number | null, now: number): BurracoState {
  const lastHand = burracoScoreHand({ ...s, closedBy });
  const scores = [...s.scores];
  for (const team of lastHand) {
    for (const i of new Set(team.seats.map((seat) => scoreOf(s, seat)))) scores[i] += team.each;
  }
  const best = Math.max(...scores);
  let winners: PlayerId[] | null = null;
  if (best >= s.target) {
    // In 3 the two of a pair can win together; players of different teams on a par draw.
    const top = s.seats.flatMap((_, seat) => (scores[scoreOf(s, seat)] === best ? [seat] : []));
    winners = new Set(top.map((seat) => s.sides[seat])).size > 1 ? [] : top.map((seat) => s.seats[seat]);
  }
  return {
    ...s,
    scores,
    lastHand,
    closedBy,
    phase: winners ? 'over' : 'summary',
    winners,
    last: closedBy === null ? { kind: 'deckEnd' } : { kind: 'close', seat: closedBy },
    stepAt: now,
    turnEnds: null,
  };
}

function nextTurn(s: BurracoState, now: number): BurracoState {
  const turn = (s.turn + 1) % s.seats.length;
  return { ...s, turn, phase: 'draw', stepAt: now, turnEnds: turnLimit(s, turn, now), pickedSingle: null };
}

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

function cardsFromHand(hand: BurracoCard[], ids: unknown): BurracoCard[] | null {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > hand.length) return null;
  if (new Set(ids).size !== ids.length) return null;
  const cards = ids.map((id) => hand.find((c) => c.id === id));
  return cards.every((c) => c !== undefined) ? (cards as BurracoCard[]) : null;
}

/**
 * Checks the cards left in hand after laying some down: with the pozzetto
 * taken there must be one left to discard, and a single card left means
 * closing, which takes a burraco and a card that isn't wild.
 */
function checkLeft(s: BurracoState, seat: number, left: BurracoCard[], melds: BurracoMeld[]): string | null {
  const team = burracoTeamOf(s, seat);
  if (!s.took[team]) return null;
  if (left.length === 0) return msg('Keep at least one card to discard');
  if (left.length === 1) {
    if (!melds.some((m) => m.team === team && burracoIsBurraco(m)))
      return msg('Closing takes at least one burraco: keep at least 2 cards');
    if (burracoIsWild(left[0])) return msg("You can't close by discarding a joker or a 2");
  }
  return null;
}

function check(s: BurracoState, move: unknown, player: PlayerId): MoveCheck<BurracoMove> {
  if (s.phase === 'over') return fail(msg('The game is over'));
  const m = move as Partial<Record<string, unknown>> | null;
  if (!m || typeof m !== 'object') return fail(msg('Invalid move'));
  const seat = s.seats.indexOf(player);
  if (seat < 0) return fail(msg("You're not at the table"));
  if (s.phase === 'summary')
    return m.type === 'next' ? { ok: true, move: { type: 'next' } } : fail(msg('The hand is over'));
  if (seat !== s.turn) return fail(msg("It's not your turn"));
  const hand = s.hands[seat];
  const team = burracoTeamOf(s, seat);
  switch (m.type) {
    case 'draw':
      if (s.phase !== 'draw') return fail(msg('You already drew'));
      return { ok: true, move: { type: 'draw' } };
    case 'pickup':
      if (s.phase !== 'draw') return fail(msg('You already drew'));
      if (s.discard.length === 0) return fail(msg('There are no discards'));
      return { ok: true, move: { type: 'pickup' } };
    case 'meld': {
      if (s.phase !== 'play') return fail(msg('Draw a card first'));
      const cards = cardsFromHand(hand, m.cards);
      if (!cards) return fail(msg('Invalid cards'));
      const arranged = burracoArrange(cards);
      if (!arranged) return fail(msg("These cards don't make a run or a set"));
      const melds = [...s.melds, { id: -1, team, ...arranged }];
      const err = checkLeft(
        s,
        seat,
        hand.filter((c) => !cards.includes(c)),
        melds,
      );
      return err ? fail(err) : { ok: true, move: { type: 'meld', cards: cards.map((c) => c.id) } };
    }
    case 'attach': {
      if (s.phase !== 'play') return fail(msg('Draw a card first'));
      const meld = s.melds.find((x) => x.id === m.meld);
      if (!meld) return fail(msg('Invalid meld'));
      if (meld.team !== team) return fail(msg("You can only add to your team's melds"));
      const cards = cardsFromHand(hand, m.cards);
      if (!cards) return fail(msg('Invalid cards'));
      const arranged = burracoArrange([...meld.cards, ...cards], meld.kind);
      if (!arranged) return fail(msg("These cards don't fit this meld"));
      const melds = s.melds.map((x) => (x === meld ? { ...x, ...arranged } : x));
      const err = checkLeft(
        s,
        seat,
        hand.filter((c) => !cards.includes(c)),
        melds,
      );
      return err ? fail(err) : { ok: true, move: { type: 'attach', meld: meld.id, cards: cards.map((c) => c.id) } };
    }
    case 'discard': {
      if (s.phase !== 'play') return fail(msg('Draw a card first'));
      const card = hand.find((c) => c.id === m.card);
      if (!card) return fail(msg('Invalid card'));
      if (card.id === s.pickedSingle && hand.length > 1)
        return fail(msg("You can't discard right away the card taken from the discards"));
      if (hand.length === 1 && s.took[team]) {
        if (!teamHasBurraco(s, team)) return fail(msg('Closing takes at least one burraco'));
        if (burracoIsWild(card)) return fail(msg("You can't close by discarding a joker or a 2"));
      }
      return { ok: true, move: { type: 'discard', card: card.id } };
    }
    default:
      return fail(msg('Invalid move'));
  }
}

/**
 * The seat takes the next pozzetto for its team. In 3, the first one to take
 * it (the 18 cards) stays alone and the other two become a pair: their melds
 * go to the team of the first of them.
 */
function takePozzetto(s: BurracoState, seat: number): { s: BurracoState; alone: boolean } {
  const team = burracoTeamOf(s, seat);
  const [pozzetto, ...pozzetti] = s.pozzetti;
  const alone = s.seats.length === 3 && !s.allAlone && !s.took.some(Boolean);
  let next: BurracoState = {
    ...s,
    hands: s.hands.map((h, i) => (i === seat ? pozzetto : h)),
    pozzetti,
    took: s.took.map((t, i) => (i === team ? true : t)),
  };
  if (alone) {
    const pair = s.seats.flatMap((_, i) => (i === seat ? [] : [s.sides[i]]));
    const joined = Math.min(...pair);
    const sides = s.sides.map((x) => (pair.includes(x) ? joined : x));
    next = { ...next, sides, melds: next.melds.map((m) => (pair.includes(m.team) ? { ...m, team: joined } : m)) };
  }
  return { s: next, alone };
}

/** A hand ran out while laying cards down: the team takes its pozzetto and plays on. */
function takeFlying(s: BurracoState, seat: number): BurracoState {
  const team = burracoTeamOf(s, seat);
  if (s.hands[seat].length > 0 || s.took[team]) return s;
  const taken = takePozzetto(s, seat);
  return { ...taken.s, last: { kind: 'pozzetto', seat, flying: true, alone: taken.alone } };
}

function apply(s: BurracoState, move: BurracoMove, seat: number, now: number): BurracoState {
  const hand = s.hands[seat];
  const team = burracoTeamOf(s, seat);
  const setHand = (h: BurracoCard[]) => s.hands.map((x, i) => (i === seat ? h : x));
  const base = { ...s, seq: s.seq + 1, stepAt: now };
  switch (move.type) {
    case 'next':
      return deal({ ...base, dealer: (s.dealer + 1) % s.seats.length, round: s.round + 1, lastHand: null }, now);
    case 'draw':
      return {
        ...base,
        hands: setHand([...hand, s.deck[0]]),
        deck: s.deck.slice(1),
        phase: 'play',
        last: { kind: 'draw', seat },
      };
    case 'pickup':
      return {
        ...base,
        hands: setHand([...hand, ...s.discard]),
        discard: [],
        phase: 'play',
        pickedSingle: s.discard.length === 1 ? s.discard[0].id : null,
        last: { kind: 'pickup', seat, count: s.discard.length },
      };
    case 'meld': {
      const cards = move.cards.map((id) => hand.find((c) => c.id === id)!);
      const meld: BurracoMeld = { id: s.nextMeld, team, ...burracoArrange(cards)! };
      const next = {
        ...base,
        hands: setHand(hand.filter((c) => !cards.includes(c))),
        melds: [...s.melds, meld],
        nextMeld: s.nextMeld + 1,
        last: { kind: 'meld', seat, meld: meld.id } as BurracoEvent,
      };
      return takeFlying(next, seat);
    }
    case 'attach': {
      const cards = move.cards.map((id) => hand.find((c) => c.id === id)!);
      const next = {
        ...base,
        hands: setHand(hand.filter((c) => !cards.includes(c))),
        melds: s.melds.map((x) =>
          x.id === move.meld ? { ...x, ...burracoArrange([...x.cards, ...cards], x.kind)! } : x,
        ),
        last: { kind: 'attach', seat, meld: move.meld, count: cards.length } as BurracoEvent,
      };
      return takeFlying(next, seat);
    }
    case 'discard': {
      const card = hand.find((c) => c.id === move.card)!;
      const left = hand.filter((c) => c !== card);
      let next: BurracoState = {
        ...base,
        hands: setHand(left),
        discard: [...s.discard, card],
        last: { kind: 'discard', seat, card, pozzetto: false },
      };
      if (left.length === 0) {
        if (s.took[team]) return endHand(next, seat, now);
        // Out of cards with the discard: the pozzetto is played from the next turn.
        const taken = takePozzetto(next, seat);
        next = { ...taken.s, last: { kind: 'discard', seat, card, pozzetto: true, alone: taken.alone } };
      }
      if (next.deck.length <= BURRACO_DECK_END) return endHand(next, null, now);
      return nextTurn(next, now);
    }
  }
}

/* ---------- Computer players ---------- */

const teamMelds = (s: BurracoState, team: number) => s.melds.filter((m) => m.team === team);

/** Natural groups and sequences that can be laid down with these cards. */
function naturalMelds(hand: BurracoCard[]): BurracoCard[][] {
  const found: BurracoCard[][] = [];
  const naturals = hand.filter((c) => !burracoIsWild(c));
  // Groups: one card per suit and rank is enough (the twin card can go in a sequence).
  for (let rank = 1; rank <= 13; rank++) {
    const same = naturals.filter((c) => c.rank === rank);
    if (same.length >= BURRACO_MIN_MELD) found.push(same);
  }
  for (let suit = 0; suit < 4; suit++) {
    const bySuit = new Map<number, BurracoCard>();
    for (const c of hand) if (c.suit === suit && c.rank !== 0) bySuit.set(c.rank, c);
    if (bySuit.has(1)) bySuit.set(14, bySuit.get(1)!);
    let run: BurracoCard[] = [];
    for (let r = 1; r <= 15; r++) {
      const c = bySuit.get(r);
      if (c && !run.includes(c)) run.push(c);
      else {
        if (run.length >= BURRACO_MIN_MELD) found.push(run);
        run = c ? [c] : [];
      }
    }
  }
  return found.sort((a, b) => b.length - a.length);
}

/** Pairs that a wild card turns into a meld. */
function wildMelds(hand: BurracoCard[]): BurracoCard[][] {
  const wild = hand.find((c) => c.rank === 0) ?? hand.find((c) => c.rank === 2);
  if (!wild) return [];
  const naturals = hand.filter((c) => !burracoIsWild(c));
  const found: BurracoCard[][] = [];
  for (let i = 0; i < naturals.length; i++) {
    for (let j = i + 1; j < naturals.length; j++) {
      const a = naturals[i];
      const b = naturals[j];
      if (a.id === b.id || (a.rank === b.rank && a.suit === b.suit)) continue;
      if (burracoArrange([a, b, wild])) found.push([a, b, wild]);
    }
  }
  return found;
}

/** How useful a card is to keep: it goes with other cards in hand. */
function keepScore(hand: BurracoCard[], c: BurracoCard): number {
  if (burracoIsWild(c)) return 1000;
  let score = 0;
  for (const o of hand) {
    if (o === c || burracoIsWild(o)) continue;
    if (o.rank === c.rank && o.suit !== c.suit) score += 3;
    if (o.suit === c.suit) {
      const d = Math.abs(o.rank - c.rank);
      const dAce =
        c.rank === 1 || o.rank === 1 ? Math.abs((o.rank === 1 ? 14 : o.rank) - (c.rank === 1 ? 14 : c.rank)) : 99;
      const near = Math.min(d, dAce);
      if (near === 1) score += 4;
      else if (near === 2) score += 2;
    }
  }
  return score;
}

const canAttach = (meld: BurracoMeld, c: BurracoCard) => burracoArrange([...meld.cards, c], meld.kind) !== null;

/** Next move of a computer player (it only looks at its hand and the table). */
export function burracoCpuMove(s: BurracoState, seat: number): BurracoMove {
  const player = s.seats[seat];
  const team = burracoTeamOf(s, seat);
  const hand = s.hands[seat];
  const ok = (move: BurracoMove) => check(s, move, player).ok;
  if (s.phase === 'draw') {
    // Take the discards only to lay something down at once (so the deck always runs down).
    if (s.discard.length === 0) return { type: 'draw' };
    const after = apply(s, { type: 'pickup' }, seat, s.stepAt);
    if (burracoCpuMove(after, seat).type === 'discard') return { type: 'draw' };
    // A single card can't be discarded at once: take it only if the turn lays it down.
    if (after.pickedSingle !== null) {
      let t = after;
      for (let i = 0; i < 30 && t.phase === 'play' && t.turn === seat; i++) {
        const next = burracoCpuMove(t, seat);
        if (next.type === 'discard') break;
        t = apply(t, next, seat, s.stepAt);
      }
      if (t.hands[seat].some((c) => c.id === after.pickedSingle)) return { type: 'draw' };
    }
    return { type: 'pickup' };
  }
  // 1. Natural cards on the team's melds.
  for (const c of hand) {
    if (burracoIsWild(c)) continue;
    for (const m of teamMelds(s, team)) {
      const move: BurracoMove = { type: 'attach', meld: m.id, cards: [c.id] };
      if (canAttach(m, c) && ok(move)) return move;
    }
  }
  // 2. New natural melds.
  for (const cards of naturalMelds(hand)) {
    const move: BurracoMove = { type: 'meld', cards: cards.map((c) => c.id) };
    if (ok(move)) return move;
  }
  // 3. A wild card to complete a burraco, or to lay down a pair while the hand is big.
  for (const c of hand.filter(burracoIsWild)) {
    for (const m of teamMelds(s, team)) {
      if (m.wild !== null || m.cards.length < BURRACO_BURRACO - 1) continue;
      const move: BurracoMove = { type: 'attach', meld: m.id, cards: [c.id] };
      if (canAttach(m, c) && ok(move)) return move;
    }
  }
  if (hand.length <= 4 || s.took[team]) {
    for (const cards of wildMelds(hand)) {
      const move: BurracoMove = { type: 'meld', cards: cards.map((c) => c.id) };
      if (ok(move)) return move;
    }
  }
  // 4. Rather than discarding a wild card, lay it on any meld of the team.
  const discard = cpuDiscard(s, seat);
  if (burracoIsWild(hand.find((c) => c.id === discard)!)) {
    for (const c of hand.filter(burracoIsWild)) {
      for (const m of teamMelds(s, team)) {
        const move: BurracoMove = { type: 'attach', meld: m.id, cards: [c.id] };
        if (canAttach(m, c) && ok(move)) return move;
      }
    }
  }
  return { type: 'discard', card: discard };
}

/** The card to discard: not useful to the opponents, nor to this hand. */
function cpuDiscard(s: BurracoState, seat: number): number {
  const player = s.seats[seat];
  const team = burracoTeamOf(s, seat);
  const hand = s.hands[seat];
  const theirs = s.melds.filter((m) => m.team !== team);
  const legal = hand.filter((c) => check(s, { type: 'discard', card: c.id }, player).ok);
  const score = (c: BurracoCard) =>
    keepScore(hand, c) + (theirs.some((m) => canAttach(m, c)) ? 50 : 0) - burracoValue(c) / 10;
  const best = [...legal].sort((a, b) => score(a) - score(b))[0];
  return (best ?? hand[0]).id;
}

/** A human player's time ran out: draws if needed, then discards a card that's safe to discard. */
function timeout(s: BurracoState, now: number): BurracoState {
  const seat = s.turn;
  let next = s;
  if (next.phase === 'draw') next = apply(next, { type: 'draw' }, seat, now);
  return apply(next, { type: 'discard', card: cpuDiscard(next, seat) }, seat, now);
}

/* ---------- View ---------- */

export interface BurracoView extends EarlyEndState {
  seats: PlayerId[];
  sides: number[];
  allAlone: boolean;
  /** Cards in each pozzetto not taken yet. */
  pozzettoSizes: number[];
  cpu: boolean[];
  /** The viewer's seat, -1 for spectators. */
  me: number;
  hand: BurracoCard[];
  handCounts: number[];
  deckCount: number;
  discard: BurracoCard[];
  pozzetti: number;
  took: boolean[];
  melds: BurracoMeld[];
  turn: number;
  phase: BurracoState['phase'];
  dealer: number;
  round: number;
  scores: number[];
  lastHand: BurracoHandScore[] | null;
  closedBy: number | null;
  last: BurracoEvent | null;
  seq: number;
  target: number;
  timer: BurracoTimer;
  format: BurracoFormat;
  /** Time left for the current turn (ms), null without a limit. */
  timeLeft: number | null;
  /** Time left before the next hand starts by itself (ms). */
  summaryLeft: number | null;
  pickedSingle: number | null;
  winners: PlayerId[] | null;
}

export function burracoView(s: BurracoState, viewer: PlayerId | null, now = Date.now()): BurracoView {
  const me = viewer === null ? -1 : s.seats.indexOf(viewer);
  return {
    seats: s.seats,
    sides: s.sides,
    allAlone: s.allAlone,
    pozzettoSizes: s.pozzetti.map((p) => p.length),
    cpu: s.cpu,
    me,
    hand: me >= 0 ? s.hands[me] : [],
    handCounts: s.hands.map((h) => h.length),
    deckCount: s.deck.length,
    discard: s.discard,
    pozzetti: s.pozzetti.length,
    took: s.took,
    melds: s.melds,
    turn: s.turn,
    phase: s.phase,
    dealer: s.dealer,
    round: s.round,
    scores: s.scores,
    lastHand: s.lastHand,
    closedBy: s.closedBy,
    last: s.last,
    seq: s.seq,
    target: s.target,
    timer: s.timer,
    format: s.format,
    timeLeft: s.turnEnds === null || s.phase === 'summary' || s.phase === 'over' ? null : Math.max(0, s.turnEnds - now),
    summaryLeft: s.phase === 'summary' ? Math.max(0, s.stepAt + BURRACO_SUMMARY_MS - now) : null,
    pickedSingle: me === s.turn ? s.pickedSingle : null,
    winners: s.winners,
  };
}

/* ---------- Game ---------- */

function pick<T extends string>(value: unknown, values: readonly T[], fallback: T): T {
  return values.includes(value as T) ? (value as T) : fallback;
}

function cpuDue(s: BurracoState): number {
  const first = s.phase === 'draw';
  return s.stepAt + (first ? BURRACO_CPU_FIRST_MS : BURRACO_CPU_MS);
}

const rules: TurnBasedGame<BurracoState, BurracoMove> = {
  id: 'burraco',
  minPlayers: 2,
  maxPlayers: 4,
  options: BURRACO_OPTIONS,
  teams: (count) => (count === 4 ? [0, 1, 0, 1] : null),
  setup(players, options?: GameOptions) {
    const format = pick<BurracoFormat>(options?.format, ['1v1', '3', '2v2'], '1v1');
    const { seats, cpu } = seatPlayers(players, format, String(options?.pairing ?? 'together'));
    const target = BURRACO_TARGETS[pick<BurracoTarget>(options?.target, ['quick', 'classic', 'long'], 'classic')];
    const timer = pick<BurracoTimer>(options?.timer, ['none', 'turn60', 'turn90', 'turn120'], 'none');
    const empty: BurracoState = {
      seats,
      sides: startSides(seats.length),
      allAlone: false,
      cpu,
      target,
      timer,
      format,
      hands: [],
      deck: [],
      discard: [],
      pozzetti: [],
      took: [],
      melds: [],
      turn: 0,
      phase: 'draw',
      dealer: seats.length - 1,
      round: 1,
      scores: Array.from({ length: burracoTeams({ seats }) }, () => 0),
      lastHand: null,
      closedBy: null,
      last: null,
      seq: 0,
      stepAt: 0,
      turnEnds: null,
      pickedSingle: null,
      nextMeld: 1,
      winners: null,
    };
    return deal(empty, Date.now());
  },
  currentPlayer: (s) => (s.phase === 'draw' || s.phase === 'play' ? s.seats[s.turn] : null),
  checkMove: check,
  applyMove: (s, move, player) => apply(s, move, s.seats.indexOf(player), Date.now()),
  result(s) {
    // A game saved before the 3-player rules (no sides): the server drops it on restore.
    if (!Array.isArray(s.sides) || s.sides.length !== s.seats.length) throw new Error('Burraco state without sides');
    return s.winners ? { winners: s.winners } : null;
  },
  // Games with a computer player award no points.
  participants: (s) => (s.cpu.some(Boolean) ? [] : s.seats),
  playerView: (s, viewer) => burracoView(s, viewer),
  deadline(s) {
    if (s.phase === 'over') return null;
    if (s.phase === 'summary') return s.stepAt + BURRACO_SUMMARY_MS;
    if (s.cpu[s.turn]) return cpuDue(s);
    return s.turnEnds;
  },
  expire(s, now) {
    if (s.phase === 'over') return s;
    if (s.phase === 'summary') {
      return now >= s.stepAt + BURRACO_SUMMARY_MS ? apply(s, { type: 'next' }, 0, now) : s;
    }
    if (s.cpu[s.turn]) {
      if (now < cpuDue(s)) return s;
      return apply(s, burracoCpuMove(s, s.turn), s.turn, now);
    }
    if (s.turnEnds !== null && now >= s.turnEnds) return timeout(s, now);
    return s;
  },
};

/** Ends the game at once, whatever the points. */
const stop = (s: BurracoState, winners: PlayerId[]): BurracoState => ({
  ...s,
  phase: 'over',
  turnEnds: null,
  winners,
});

export const burraco: TurnBasedGame<BurracoState, BurracoMove | EarlyEndMove> = withEarlyEnd(rules, {
  active: (s) => s.seats.filter((_, i) => !s.cpu[i]),
  // The hand can't go on without a player's cards: the opponents win (in 3, where the pair changes, both the others).
  resign(s, player) {
    const me = s.seats.indexOf(player);
    return stop(
      s,
      s.seats.filter((_, i) => (s.seats.length === 4 ? i % 2 !== me % 2 : i !== me)),
    );
  },
  draw: (s) => stop(s, []),
  resignEnds: () => true,
});
