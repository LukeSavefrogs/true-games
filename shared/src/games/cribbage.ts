import {
  cleanOptions,
  type GameOption,
  type GameResult,
  type MoveCheck,
  type PlayerId,
  type TurnBasedGame,
} from '../game';
import { msg } from '../i18n';
import { randomItem, shuffle } from '../random';

/**
 * Cribbage for two, with 52 French cards: each player gets 6 and puts 2 in the
 * crib, which belongs to the dealer. A starter is cut, the cards are played
 * counting up to 31 (the pegging), then the hands and the crib are counted.
 * The first to reach the target wins at once, even halfway through a count.
 */

export const CRIBBAGE_HAND = 6;
export const CRIBBAGE_KEEP = 4;
export const CRIBBAGE_MAX_COUNT = 31;
/** Seconds for each move with the timer: a move not made in time is made by itself. */
export const CRIBBAGE_TURN_SECONDS = { '15': 15, '30': 30 } as const;
/** Choosing the cards for the crib takes longer than playing one. */
export const CRIBBAGE_DISCARD_EXTRA_SECONDS = 15;
/** The last card played stays on the table this long before the hands are counted. */
export const CRIBBAGE_PAUSE_MS = 2200;
/** How long each count stays on the screen online, if the players don't go on before. */
export const CRIBBAGE_SHOW_SECONDS = 20;

// The numbers in the labels are the constants above (checked by the tests).
export const CRIBBAGE_OPTIONS = [
  {
    id: 'target',
    label: msg('Length'),
    default: '121',
    choices: [
      { value: '61', label: msg('Quick: to 61 points') },
      { value: '121', label: msg('Classic: to 121 points') },
    ],
  },
  {
    id: 'timer',
    label: msg('Time'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('No limits') },
      { value: '15', label: msg('Timed: 15 seconds per move') },
      { value: '30', label: msg('Timed: 30 seconds per move') },
    ],
  },
] as const satisfies readonly GameOption[];

export interface CribbageOptions {
  target: '61' | '121';
  timer: 'none' | '15' | '30';
}

export const cribbageOptions = (raw?: unknown) => cleanOptions(CRIBBAGE_OPTIONS, raw) as unknown as CribbageOptions;

/** Points to reach. */
export const cribbageTarget = (o: CribbageOptions) => Number(o.target);

export interface CribbageCard {
  id: number;
  /** 1 = ace, 11 = J, 12 = Q, 13 = K. */
  rank: number;
  /** 0 hearts, 1 diamonds (red), 2 spades, 3 clubs (black). */
  suit: number;
}

/** What a card adds to the count: figures are worth 10. */
export const cribbageValue = (c: CribbageCard) => Math.min(10, c.rank);

export const cribbageSum = (cards: readonly CribbageCard[]) => cards.reduce((n, c) => n + cribbageValue(c), 0);

export function cribbageDeck(): CribbageCard[] {
  return Array.from({ length: 52 }, (_, id) => ({ id, rank: (id % 13) + 1, suit: Math.floor(id / 13) }));
}

export type CribbageComboKind = 'fifteen' | 'thirtyone' | 'pair' | 'three' | 'four' | 'run' | 'flush' | 'nobs';

/** A combination worth points, with the cards that make it. */
export interface CribbageCombo {
  kind: CribbageComboKind;
  cards: CribbageCard[];
  points: number;
}

const SAME: Record<number, { kind: CribbageComboKind; points: number }> = {
  2: { kind: 'pair', points: 2 },
  3: { kind: 'three', points: 6 },
  4: { kind: 'four', points: 12 },
};

export const comboPoints = (combos: readonly CribbageCombo[]) => combos.reduce((n, c) => n + c.points, 0);

/** Points of the last card of `pile`, the cards played since the count started. */
export function cribbagePegging(pile: readonly CribbageCard[]): CribbageCombo[] {
  const out: CribbageCombo[] = [];
  const count = cribbageSum(pile);
  if (count === 15) out.push({ kind: 'fifteen', cards: [...pile], points: 2 });
  if (count === CRIBBAGE_MAX_COUNT) out.push({ kind: 'thirtyone', cards: [...pile], points: 2 });

  const last = pile.at(-1);
  let same = 0;
  while (same < pile.length && pile[pile.length - 1 - same].rank === last?.rank) same++;
  if (same >= 2) out.push({ ...SAME[same], cards: pile.slice(-same) });

  // The longest run made by the last cards, in any order.
  for (let n = pile.length; n >= 3; n--) {
    const cards = pile.slice(-n);
    const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
    if (ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1)) {
      out.push({ kind: 'run', cards, points: n });
      break;
    }
  }
  return out;
}

/** Every combination in a hand of 4 (or the crib) with the starter. */
export function cribbageHand(hand: readonly CribbageCard[], starter: CribbageCard, crib = false): CribbageCombo[] {
  const cards = [...hand, starter].sort((a, b) => a.rank - b.rank || a.suit - b.suit);
  const out: CribbageCombo[] = [];

  for (let mask = 1; mask < 1 << cards.length; mask++) {
    const picked = cards.filter((_, i) => mask & (1 << i));
    if (cribbageSum(picked) === 15) out.push({ kind: 'fifteen', cards: picked, points: 2 });
  }

  const byRank = Array.from({ length: 14 }, (_, rank) => cards.filter((c) => c.rank === rank));
  for (const group of byRank) if (group.length >= 2) out.push({ ...SAME[group.length], cards: group });

  // Runs: with a pair inside, each of its cards makes a run of its own.
  for (let rank = 1; rank <= 13; rank++) {
    if (!byRank[rank].length || byRank[rank - 1].length) continue;
    let end = rank;
    while (end < 13 && byRank[end + 1].length) end++;
    if (end - rank + 1 < 3) continue;
    let runs: CribbageCard[][] = [[]];
    for (let r = rank; r <= end; r++) runs = runs.flatMap((run) => byRank[r].map((c) => [...run, c]));
    for (const run of runs) out.push({ kind: 'run', cards: run, points: run.length });
  }

  // Four cards of a suit count in a hand, but in the crib the starter must match too.
  if (hand.length === CRIBBAGE_KEEP && hand.every((c) => c.suit === hand[0].suit)) {
    if (starter.suit === hand[0].suit) out.push({ kind: 'flush', cards, points: 5 });
    else if (!crib) out.push({ kind: 'flush', cards: [...hand], points: 4 });
  }

  const nobs = hand.find((c) => c.rank === 11 && c.suit === starter.suit);
  if (nobs) out.push({ kind: 'nobs', cards: [nobs], points: 1 });
  return out;
}

/** What happened with the last move, in order. */
export type CribbageEvent =
  /** A Jack was cut as the starter ("his heels"). */
  | { kind: 'heels'; seat: number; points: number }
  | {
      kind: 'play';
      seat: number;
      card: CribbageCard;
      /** The count after the card. */
      count: number;
      combos: CribbageCombo[];
      points: number;
      /** Played by itself because time ran out. */
      auto: boolean;
    }
  /** `seat` can't play without going over 31. */
  | { kind: 'go'; seat: number }
  /** A point for the last card before the count starts again, or of the hand. */
  | { kind: 'last'; seat: number; points: number; end: boolean };

export interface CribbageCount {
  /** Who scores it. */
  seat: number;
  crib: boolean;
  cards: CribbageCard[];
  combos: CribbageCombo[];
  /** All the points of the cards, even if the game ended before pegging them all. */
  points: number;
}

/** discard: both choose for the crib; play: the pegging; pause: the last card stays in sight; show: the counts. */
export type CribbagePhase = 'discard' | 'play' | 'pause' | 'show' | 'over';

export interface CribbagePlayed {
  seat: number;
  card: CribbageCard;
}

interface CribbagePublic {
  players: PlayerId[];
  options: CribbageOptions;
  phase: CribbagePhase;
  /** Number of the hand (from 1). */
  round: number;
  dealer: number;
  /** Who plays now, in the pegging. */
  turn: number;
  starter: CribbageCard | null;
  /** Cards played since the count started. */
  pile: CribbagePlayed[];
  /** The count is over: the next card starts a new pile. */
  closed: boolean;
  /** Cards played in the earlier piles of this hand. */
  played: CribbagePlayed[];
  scores: number[];
  /** Scores before each player's last points: where their back peg is. */
  previous: number[];
  events: CribbageEvent[];
  /** The counts shown so far: the other player's hand, the dealer's, the crib. */
  counts: CribbageCount[];
  /** Who wants to go on from the count on the screen. */
  ready: boolean[];
  winner: number | null;
  /** Grows at every change. */
  seq: number;
}

export interface CribbageState extends CribbagePublic {
  deck: CribbageCard[];
  /** Cards dealt and then kept, those already played included. */
  hands: CribbageCard[][];
  crib: CribbageCard[];
  /** When the move, the pause or the count on the screen ends (ms since the epoch). */
  deadline: number | null;
}

export interface CribbageView extends CribbagePublic {
  /** The viewer's seat; null for the spectator. */
  seat: number | null;
  /** The viewer's cards still to play; null for the spectator. */
  hand: CribbageCard[] | null;
  handCounts: number[];
  /** Who has already chosen the cards for the crib. */
  discarded: boolean[];
  cribCount: number;
  /** Time left for the move or the count (ms), null without a limit. */
  timeLeft: number | null;
}

export type CribbageMove = { type: 'discard'; cards: number[] } | { type: 'play'; card: number } | { type: 'ready' };

export const cribbageCount = (s: Pick<CribbagePublic, 'pile' | 'closed'>) =>
  s.closed ? 0 : cribbageSum(s.pile.map((p) => p.card));

/** Cards of a hand still to be played. */
function unplayed(s: CribbageState, seat: number): CribbageCard[] {
  if (s.phase === 'discard') return s.hands[seat];
  const gone = new Set([...s.played, ...s.pile].map((p) => p.card.id));
  return s.hands[seat].filter((c) => !gone.has(c.id));
}

const fits = (count: number) => (c: CribbageCard) => count + cribbageValue(c) <= CRIBBAGE_MAX_COUNT;

/** Cards of `hand` that don't go over 31. */
export const cribbagePlayable = (s: Pick<CribbagePublic, 'pile' | 'closed'>, hand: readonly CribbageCard[]) =>
  hand.filter(fits(cribbageCount(s)));

function timeLimit(o: CribbageOptions, now: number, extraSeconds = 0): number | null {
  return o.timer === 'none' ? null : now + (CRIBBAGE_TURN_SECONDS[o.timer] + extraSeconds) * 1000;
}

function deal(s: CribbageState, now: number): CribbageState {
  const deck = shuffle(cribbageDeck());
  return {
    ...s,
    phase: 'discard',
    deck,
    hands: s.players.map(() => deck.splice(0, CRIBBAGE_HAND)),
    crib: [],
    starter: null,
    pile: [],
    played: [],
    closed: false,
    events: [],
    counts: [],
    ready: s.players.map(() => false),
    turn: 1 - s.dealer,
    deadline: timeLimit(s.options, now, CRIBBAGE_DISCARD_EXTRA_SECONDS),
  };
}

/** Moves the pegs of `seat`: reaching the target ends the game at once. */
function score(s: CribbageState, seat: number, points: number): CribbageState {
  if (!points || s.winner !== null) return s;
  const target = cribbageTarget(s.options);
  const total = Math.min(target, s.scores[seat] + points);
  const next = {
    ...s,
    scores: s.scores.map((v, i) => (i === seat ? total : v)),
    previous: s.previous.map((v, i) => (i === seat ? s.scores[seat] : v)),
  };
  return total < target ? next : { ...next, phase: 'over', winner: seat, deadline: null };
}

function discard(s: CribbageState, seat: number, ids: readonly number[], now: number): CribbageState {
  const next: CribbageState = {
    ...s,
    crib: [...s.crib, ...s.hands[seat].filter((c) => ids.includes(c.id))],
    hands: s.hands.map((h, i) => (i === seat ? h.filter((c) => !ids.includes(c.id)) : h)),
  };
  if (next.hands.some((h) => h.length > CRIBBAGE_KEEP)) return next;
  // Everyone has chosen: the starter is cut.
  const deck = next.deck.slice();
  const starter = deck.pop()!;
  const cut: CribbageState = { ...next, deck, starter, phase: 'play', deadline: timeLimit(s.options, now) };
  if (starter.rank !== 11) return cut;
  return score({ ...cut, events: [{ kind: 'heels', seat: s.dealer, points: 2 }] }, s.dealer, 2);
}

function play(s: CribbageState, seat: number, card: CribbageCard, now: number, auto: boolean): CribbageState {
  const pile = [...(s.closed ? [] : s.pile), { seat, card }];
  const combos = cribbagePegging(pile.map((p) => p.card));
  const points = comboPoints(combos);
  const count = cribbageSum(pile.map((p) => p.card));
  let next: CribbageState = {
    ...s,
    played: s.closed ? [...s.played, ...s.pile] : s.played,
    pile,
    closed: false,
    events: [{ kind: 'play', seat, card, count, combos, points, auto }],
    deadline: timeLimit(s.options, now),
  };
  next = score(next, seat, points);
  if (next.winner !== null) return next;

  const other = 1 - seat;
  const left = [unplayed(next, 0), unplayed(next, 1)];
  const done = !left[0].length && !left[1].length;
  if (count < CRIBBAGE_MAX_COUNT) {
    if (left[other].some(fits(count))) return { ...next, turn: other };
    const goOn = left[seat].some(fits(count));
    // Said once: not again at each card added after it.
    const said = s.pile.at(-1)?.seat === seat && !s.closed;
    if (left[other].length && !said) next = { ...next, events: [...next.events, { kind: 'go', seat: other }] };
    if (goOn) return { ...next, turn: seat };
    next = score({ ...next, events: [...next.events, { kind: 'last', seat, points: 1, end: done }] }, seat, 1);
    if (next.winner !== null) return next;
  }
  if (done) return { ...next, closed: true, phase: 'pause', deadline: now + CRIBBAGE_PAUSE_MS };
  return { ...next, closed: true, turn: left[other].length ? other : seat };
}

/** Counts the next cards: the other player's hand, the dealer's, then the crib. After them, a new hand. */
function countNext(s: CribbageState, now: number): CribbageState {
  const step = s.counts.length;
  if (step === 3) return deal({ ...s, round: s.round + 1, dealer: 1 - s.dealer }, now);
  const crib = step === 2;
  const seat = step === 0 ? 1 - s.dealer : s.dealer;
  const cards = crib ? s.crib : s.hands[seat];
  const combos = cribbageHand(cards, s.starter!, crib);
  const points = comboPoints(combos);
  return score(
    {
      ...s,
      phase: 'show',
      events: [],
      counts: [...s.counts, { seat, crib, cards, combos, points }],
      ready: s.players.map(() => false),
      deadline: now + CRIBBAGE_SHOW_SECONDS * 1000,
    },
    seat,
    points,
  );
}

const bump = (s: CribbageState): CribbageState => ({ ...s, seq: s.seq + 1 });

function apply(s: CribbageState, move: CribbageMove, seat: number, now: number, auto = false): CribbageState {
  if (move.type === 'discard') return bump(discard(s, seat, move.cards, now));
  if (move.type === 'play') return bump(play(s, seat, s.hands[seat].find((c) => c.id === move.card)!, now, auto));
  const ready = s.ready.map((r, i) => r || i === seat);
  return bump(ready.every(Boolean) ? countNext(s, now) : { ...s, ready });
}

const fail = (error: string): MoveCheck<CribbageMove> => ({ ok: false, error });

export const cribbage: TurnBasedGame<CribbageState, CribbageMove> = {
  id: 'cribbage',
  minPlayers: 2,
  maxPlayers: 2,
  options: CRIBBAGE_OPTIONS,

  setup(players, raw) {
    const list = players.slice(0, 2);
    // The second player deals first, so the first one starts.
    const empty: CribbageState = {
      players: list,
      options: cribbageOptions(raw),
      phase: 'discard',
      round: 1,
      dealer: 1,
      turn: 0,
      starter: null,
      pile: [],
      closed: false,
      played: [],
      scores: [0, 0],
      previous: [0, 0],
      events: [],
      counts: [],
      ready: [false, false],
      winner: null,
      seq: 0,
      deck: [],
      hands: [],
      crib: [],
      deadline: null,
    };
    return deal(empty, Date.now());
  },

  currentPlayer: (s) => cribbageCurrent(s),

  checkMove(s, move, player) {
    if (s.phase === 'over') return fail(msg('The game is over'));
    const seat = s.players.indexOf(player);
    if (seat < 0 || typeof move !== 'object' || move === null) return fail(msg('Invalid move'));
    const m = move as { type?: unknown; cards?: unknown; card?: unknown };
    if (m.type === 'ready') {
      if (s.phase !== 'show' || s.ready[seat]) return fail(msg('Invalid move'));
      return { ok: true, move: { type: 'ready' } };
    }
    if (m.type === 'discard') {
      if (s.phase !== 'discard') return fail(msg('Invalid move'));
      if (s.hands[seat].length === CRIBBAGE_KEEP) return fail(msg('You have already chosen your cards'));
      const cards = m.cards;
      if (!Array.isArray(cards) || cards.length !== 2 || cards[0] === cards[1])
        return fail(msg('Choose 2 cards for the crib'));
      if (!cards.every((id) => s.hands[seat].some((c) => c.id === id))) return fail(msg("You don't have this card"));
      return { ok: true, move: { type: 'discard', cards: [cards[0], cards[1]] } };
    }
    if (m.type !== 'play' || s.phase !== 'play') return fail(msg('Invalid move'));
    if (s.turn !== seat) return fail(msg("It's not your turn"));
    const card = unplayed(s, seat).find((c) => c.id === m.card);
    if (!card) return fail(msg("You don't have this card"));
    if (!cribbagePlayable(s, [card]).length) return fail(msg('This card goes over 31'));
    return { ok: true, move: { type: 'play', card: card.id } };
  },

  applyMove: (s, move, player) => apply(s, move, s.players.indexOf(player), Date.now()),

  result: (s): GameResult | null => (s.winner === null ? null : { winners: [s.players[s.winner]] }),

  participants: (s) => s.players,

  playerView: (s, viewer) => cribbageView(s, viewer),

  deadline: (s) => (s.phase === 'over' ? null : s.deadline),

  expire(s, now) {
    if (s.phase === 'over' || s.deadline === null || s.deadline > now) return s;
    if (s.phase === 'pause' || s.phase === 'show') return bump(countNext(s, now));
    if (s.phase === 'play')
      return apply(s, cribbageCpuMove(cribbageView(s, s.players[s.turn], now)), s.turn, now, true);
    return s.players.reduce((at, id, seat) => {
      if (at.hands[seat].length === CRIBBAGE_KEEP) return at;
      return apply(at, cribbageCpuMove(cribbageView(at, id, now)), seat, now, true);
    }, s);
  },
};

/** Whose turn it is: nobody's while both choose, or read a count. */
export const cribbageCurrent = (v: Pick<CribbagePublic, 'phase' | 'players' | 'turn'>) =>
  v.phase === 'play' ? v.players[v.turn] : null;

export function cribbageView(s: CribbageState, viewer: PlayerId | null, now = Date.now()): CribbageView {
  const { deck: _deck, hands, crib, deadline, ...pub } = s;
  const at = viewer === null ? -1 : s.players.indexOf(viewer);
  return {
    ...pub,
    seat: at >= 0 ? at : null,
    hand: at >= 0 ? unplayed(s, at) : null,
    handCounts: hands.map((_, i) => unplayed(s, i).length),
    discarded: hands.map((h) => h.length === CRIBBAGE_KEEP),
    cribCount: crib.length,
    timeLeft: s.phase !== 'over' && deadline !== null ? Math.max(0, deadline - now) : null,
  };
}

export type CribbageLevel = 'easy' | 'medium' | 'hard';

/** About how much two cards are worth in the crib, before knowing the others. */
function cribWorth([a, b]: readonly CribbageCard[]): number {
  const gap = Math.abs(a.rank - b.rank);
  return (
    (gap === 0 ? 2.5 : gap === 1 ? 1 : gap === 2 ? 0.6 : 0) +
    (cribbageValue(a) + cribbageValue(b) === 15 ? 2 : 0) +
    [a, b].filter((c) => c.rank === 5).length * 1.6 +
    (a.suit === b.suit ? 0.1 : 0)
  );
}

function cpuDiscard(v: CribbageView, level: CribbageLevel): CribbageMove {
  const hand = v.hand!;
  const pairs = hand.flatMap((a, i) => hand.slice(i + 1).map((b) => [a, b]));
  const ids = (cards: CribbageCard[]): CribbageMove => ({ type: 'discard', cards: cards.map((c) => c.id) });
  // An easy CPU often throws two cards at random.
  if (level === 'easy' && Math.random() < 0.6) return ids(randomItem(pairs));
  const starters = cribbageDeck().filter((c) => !hand.some((h) => h.id === c.id));
  let best: { cards: CribbageCard[]; value: number } | null = null;
  for (const cards of pairs) {
    const kept = hand.filter((c) => !cards.includes(c));
    // The average over every starter; the easier levels don't look at the crib.
    let value = starters.reduce((n, st) => n + comboPoints(cribbageHand(kept, st)), 0) / starters.length;
    if (level === 'hard') value += cribWorth(cards) * (v.dealer === v.seat ? 1 : -1);
    if (!best || value > best.value) best = { cards, value };
  }
  return ids(best!.cards);
}

function cpuPlay(v: CribbageView, level: CribbageLevel): CribbageMove {
  const options = cribbagePlayable(v, v.hand!);
  const pile = v.closed ? [] : v.pile.map((p) => p.card);
  if (level === 'easy' && Math.random() < 0.5) return { type: 'play', card: randomItem(options).id };
  const seen = new Set([...v.hand!, ...[...v.played, ...v.pile].map((p) => p.card), v.starter!].map((c) => c.id));
  const unseen = cribbageDeck().filter((c) => !seen.has(c.id));
  let best: { card: CribbageCard; value: number } | null = null;
  for (const card of options) {
    const after = [...pile, card];
    const count = cribbageSum(after);
    let value = comboPoints(cribbagePegging(after));
    if (level === 'hard' && v.handCounts[1 - v.seat!] > 0 && count < CRIBBAGE_MAX_COUNT) {
      // What the other player would score on average with a card never seen.
      const replies = unseen.map((c) =>
        count + cribbageValue(c) > CRIBBAGE_MAX_COUNT ? 0 : comboPoints(cribbagePegging([...after, c])),
      );
      value -= (replies.reduce((a, b) => a + b, 0) / replies.length) * 2;
    } else if (count === 5 || count === 21) {
      // A figure would make 15 or 31.
      value -= 1;
    }
    // Between equals, the high card goes first: the low ones are useful near 31.
    value += cribbageValue(card) * 0.02 + Math.random() * 0.01;
    if (!best || value > best.value) best = { card, value };
  }
  return { type: 'play', card: best!.card.id };
}

/** CPU move: sees only its own hand and the table. */
export function cribbageCpuMove(v: CribbageView, level: CribbageLevel = 'medium'): CribbageMove {
  if (v.phase === 'discard') return cpuDiscard(v, level);
  if (v.phase === 'play') return cpuPlay(v, level);
  return { type: 'ready' };
}
