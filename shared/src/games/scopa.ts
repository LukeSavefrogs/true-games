import { msg } from '../i18n';
import { withEarlyEnd, type EarlyEndMove, type EarlyEndState } from './earlyEnd';
import { matchWinner, newMatch, recordHand, type MatchProgress } from './match';
import {
  cleanOptions,
  type GameOption,
  type GameResult,
  type MoveCheck,
  type PlayerId,
  type TurnBasedGame,
} from '../game';
import { shuffle } from '../random';

export const SCOPA_SUITS = ['coins', 'cups', 'swords', 'clubs'] as const;
export type ScopaSuit = (typeof SCOPA_SUITS)[number];

/** rank: 1 = ace, 2..7, 8 = jack, 9 = knight, 10 = king. It's also the value for captures. */
export interface ScopaCard {
  suit: ScopaSuit;
  rank: number;
}

export const SCOPA_TARGET = 11;

/** How the game ends: first to 11, a single hand (deal), or the first to win 2 hands. */
export const SCOPA_MODES = ['target', 'single', 'best3'] as const;
export type ScopaMode = (typeof SCOPA_MODES)[number];

/**
 * Game length, then the rule variants (all off by default). The length adds
 * "first to 11" to the values of the shared `MATCH_OPTION` (match.ts).
 */
export const SCOPA_OPTIONS = [
  {
    id: 'mode',
    label: msg('Length'),
    default: 'target',
    choices: [
      { value: 'target', label: msg('First to 11 points') },
      { value: 'single', label: msg('Single game: one hand only') },
      { value: 'best3', label: msg('Best of 3: first to win 2 hands') },
    ],
  },
  {
    id: 'aceTakesAll',
    label: msg('Ace takes all'),
    description: msg(
      "The ace takes every card on the table (if there's already an ace there, it takes only that). It doesn't count as a sweep.",
    ),
    default: false,
  },
  {
    id: 'aceScopa',
    label: msg('Ace sweep'),
    description: msg('The Ace takes all capture also counts as a sweep. Without Ace takes all it has no effect.'),
    default: false,
  },
  {
    id: 'napola',
    label: msg('Napola'),
    description: msg(
      'Ace, 2 and 3 of Coins score as many points as the Coins in a row (3, 4, 5…). With all 10 you win at once.',
    ),
    default: false,
  },
  {
    id: 'optionalCapture',
    label: msg('Optional capture'),
    description: msg(
      'You can lay a card down even if you could capture. If you capture, the card of equal value always takes precedence.',
    ),
    default: false,
  },
] as const satisfies readonly GameOption[];

type ScopaFlag = Exclude<(typeof SCOPA_OPTIONS)[number]['id'], 'mode'>;
export type ScopaOptions = Record<ScopaFlag, boolean> & { mode: ScopaMode };

export const scopaOptions = (raw?: unknown) => cleanOptions(SCOPA_OPTIONS, raw) as ScopaOptions;

/** Primiera values per rank (index = rank). */
const PRIMIERA = [0, 16, 12, 13, 14, 15, 18, 21, 10, 10, 10];

/** Team (or player, with two) of a seat: 1st and 3rd against 2nd and 4th. */
export const scopaSide = (seat: number) => seat % 2;

export interface ScopaRoundSide {
  cards: number;
  coins: number;
  settebello: boolean;
  /** Sum of the best cards per suit; 0 if a suit is missing. */
  primiera: number;
  /** Napola points (0 = no napola or variant off). */
  napola: number;
  scope: number;
  /** Points scored in this hand. */
  points: number;
}

export interface ScopaSummary {
  /** Hand number (from 1). */
  round: number;
  sides: ScopaRoundSide[];
  /** Who scored each point (team index, null = nobody). */
  awards: { cards: number | null; coins: number | null; settebello: number | null; primiera: number | null };
  /** Total score after the hand. */
  scores: number[];
  /** "Best of 3" only: team that won the hand (null = tied hand, it doesn't count). */
  handWinner?: number | null;
  /** "Best of 3" only: hands won per team, after this one. */
  handsWon?: number[];
}

export interface ScopaLast {
  seat: number;
  card: ScopaCard;
  taken: ScopaCard[];
  scopa: boolean;
}

/** Part of the state visible to everyone. */
interface ScopaPublic extends EarlyEndState {
  players: PlayerId[];
  options: ScopaOptions;
  table: ScopaCard[];
  turn: number;
  /** Scope (sweeps) of the current hand, per team. */
  scope: number[];
  /** Total points, per team. */
  scores: number[];
  /** Current hand (from 1). */
  round: number;
  /** Team that captured last (takes the cards left on the table). */
  lastTaker: number | null;
  last: ScopaLast | null;
  /** Summary of the last completed hand. */
  summary: ScopaSummary | null;
  /** Hands won and played, in the "best of 3" mode only. */
  match?: MatchProgress;
  /** Winning team. */
  winner: number | null;
  /** The game ended in a draw (single hand with equal points, or by agreement). */
  draw: boolean;
}

export interface ScopaState extends ScopaPublic {
  deck: ScopaCard[];
  hands: ScopaCard[][];
  /** Cards captured, per team. */
  captures: ScopaCard[][];
}

/** What a player (or a spectator) sees: no cards of others. */
export interface ScopaView extends ScopaPublic {
  /** The viewer's hand; null for the spectator. */
  hand: ScopaCard[] | null;
  /** The viewer's seat; null for the spectator. */
  seat: number | null;
  handCounts: number[];
  deckCount: number;
  /** Cards captured, per team. */
  captureCounts: number[];
}

export interface ScopaMove {
  card: ScopaCard;
  /** Cards taken from the table (empty = the card stays on the table). */
  take: ScopaCard[];
}

export const sameCard = (a: ScopaCard, b: ScopaCard) => a.suit === b.suit && a.rank === b.rank;
export const isSettebello = (c: ScopaCard) => c.suit === 'coins' && c.rank === 7;

function newDeck(): ScopaCard[] {
  return shuffle(SCOPA_SUITS.flatMap((suit) => Array.from({ length: 10 }, (_, i) => ({ suit, rank: i + 1 }))));
}

/**
 * Possible captures playing `card`: the single cards of equal value if any
 * (mandatory), otherwise the combinations of several cards that add up to the value.
 */
export function scopaCaptureOptions(table: ScopaCard[], card: ScopaCard, opts?: Partial<ScopaOptions>): ScopaCard[][] {
  const same = table.filter((c) => c.rank === card.rank);
  if (same.length) return same.map((c) => [c]);
  if (opts?.aceTakesAll && card.rank === 1) return table.length ? [table] : [];
  const out: ScopaCard[][] = [];
  const walk = (from: number, sum: number, picked: ScopaCard[]) => {
    if (sum === card.rank) {
      if (picked.length >= 2) out.push(picked);
      return;
    }
    for (let i = from; i < table.length; i++) {
      if (sum + table[i].rank <= card.rank) walk(i + 1, sum + table[i].rank, [...picked, table[i]]);
    }
  };
  walk(0, 0, []);
  return out;
}

/** Is it an "asso piglia tutto" capture (not with an ace already on the table)? */
export const scopaIsAceSweep = (opts: Partial<ScopaOptions>, card: ScopaCard, take: ScopaCard[]) =>
  !!opts.aceTakesAll && card.rank === 1 && take.length > 0 && !take.some((c) => c.rank === 1);

/** Does the capture count as a scopa? */
export function scopaCountsAsScopa(
  opts: Partial<ScopaOptions>,
  card: ScopaCard,
  take: ScopaCard[],
  rest: ScopaCard[],
  lastPlay: boolean,
) {
  if (!take.length || rest.length || lastPlay) return false;
  return !scopaIsAceSweep(opts, card, take) || !!opts.aceScopa;
}

/** Napola: coins in sequence from the ace, at least up to the 3 (0 if none). */
export function scopaNapola(cards: ScopaCard[]): number {
  let n = 0;
  while (n < 10 && cards.some((c) => c.suit === 'coins' && c.rank === n + 1)) n++;
  return n >= 3 ? n : 0;
}

/** Primiera of a group of cards: 0 if at least one suit is missing. */
export function scopaPrimiera(cards: ScopaCard[]): number {
  let total = 0;
  for (const suit of SCOPA_SUITS) {
    const best = Math.max(0, ...cards.filter((c) => c.suit === suit).map((c) => PRIMIERA[c.rank]));
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

/** Index of the highest value, if it's unique and above `min`. */
function uniqueBest(values: number[], min = -Infinity): number | null {
  const best = Math.max(...values);
  if (best <= min || values.filter((v) => v === best).length > 1) return null;
  return values.indexOf(best);
}

/** End-of-hand point count. */
export function scopaScoreRound(captures: ScopaCard[][], scope: number[], opts?: Partial<ScopaOptions>) {
  const sides = captures.map((cards, i) => ({
    cards: cards.length,
    coins: cards.filter((c) => c.suit === 'coins').length,
    settebello: cards.some(isSettebello),
    primiera: scopaPrimiera(cards),
    napola: opts?.napola ? scopaNapola(cards) : 0,
    scope: scope[i],
    points: scope[i] + (opts?.napola ? scopaNapola(cards) : 0),
  }));
  const awards = {
    cards: sides.findIndex((s) => s.cards > 20),
    coins: sides.findIndex((s) => s.coins > 5),
    settebello: sides.findIndex((s) => s.settebello),
    primiera:
      uniqueBest(
        sides.map((s) => s.primiera),
        0,
      ) ?? -1,
  };
  for (const side of Object.values(awards)) if (side >= 0) sides[side].points++;
  const clean = (i: number) => (i >= 0 ? i : null);
  return {
    sides,
    awards: {
      cards: clean(awards.cards),
      coins: clean(awards.coins),
      settebello: clean(awards.settebello),
      primiera: clean(awards.primiera),
    },
  };
}

/** Winning team: at least 11 points and alone in the lead. */
export function scopaWinner(scores: number[]): number | null {
  return uniqueBest(scores, SCOPA_TARGET - 1);
}

/** Team with more points in a hand (null = tie). */
export const scopaHandWinner = (points: number[]) => uniqueBest(points);

/** Is the game over (with a winner or a draw)? */
export const scopaOver = (v: { winner: number | null; draw: boolean }) => v.winner !== null || v.draw;

function deal(players: number, round: number): Pick<ScopaState, 'deck' | 'hands' | 'table' | 'turn'> {
  const deck = newDeck();
  const table = deck.splice(0, 4);
  const hands = Array.from({ length: players }, () => deck.splice(0, 3));
  // Each hand is started by the next player.
  return { deck, hands, table, turn: (round - 1) % players };
}

const fail = (error: string): MoveCheck<ScopaMove> => ({ ok: false, error });

function parseCard(v: unknown): ScopaCard | null {
  if (typeof v !== 'object' || v === null) return null;
  const { suit, rank } = v as { suit?: unknown; rank?: unknown };
  if (!SCOPA_SUITS.includes(suit as ScopaSuit)) return null;
  if (typeof rank !== 'number' || !Number.isInteger(rank) || rank < 1 || rank > 10) return null;
  return { suit: suit as ScopaSuit, rank };
}

const sameSet = (a: ScopaCard[], b: ScopaCard[]) =>
  a.length === b.length && a.every((c) => b.some((d) => sameCard(c, d)));

export const scopaPlayersError = (count: number) =>
  count === 2 || count === 4 ? null : msg('Scopa is played by 2 or 4 (in pairs)');

const rules: TurnBasedGame<ScopaState, ScopaMove> = {
  id: 'scopa',
  minPlayers: 2,
  maxPlayers: 4,
  checkPlayers: scopaPlayersError,
  teams: (count) => (count === 4 ? [0, 1, 2, 3].map(scopaSide) : null),
  options: SCOPA_OPTIONS,

  setup(players, options) {
    const list = players.length >= 4 ? players.slice(0, 4) : players.slice(0, 2);
    const sides = 2;
    const o = scopaOptions(options);
    return {
      players: list,
      options: o,
      ...deal(list.length, 1),
      scope: Array(sides).fill(0),
      scores: Array(sides).fill(0),
      captures: Array.from({ length: sides }, () => []),
      round: 1,
      lastTaker: null,
      last: null,
      summary: null,
      match: newMatch({ match: o.mode }, sides),
      winner: null,
      draw: false,
    };
  },

  currentPlayer: (s) => (scopaOver(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (scopaOver(s)) return fail(msg('The game is over'));
    if (s.players[s.turn] !== player) return fail(msg("It's not your turn"));
    if (typeof move !== 'object' || move === null) return fail(msg('Invalid move'));
    const m = move as { card?: unknown; take?: unknown };
    const card = parseCard(m.card);
    if (!card) return fail(msg('Invalid card'));
    if (!s.hands[s.turn].some((c) => sameCard(c, card))) return fail(msg("You don't have this card"));
    if (!Array.isArray(m.take) || m.take.length > s.table.length) return fail(msg('Invalid capture'));
    const take: ScopaCard[] = [];
    for (const t of m.take) {
      const c = parseCard(t);
      if (!c || take.some((x) => sameCard(x, c))) return fail(msg('Invalid capture'));
      take.push(c);
    }
    const options = scopaCaptureOptions(s.table, card, s.options);
    if (take.length === 0) {
      if (options.length && !s.options.optionalCapture) return fail(msg('With this card you must capture'));
    } else if (!options.some((o) => sameSet(o, take))) {
      const same = s.table.some((c) => c.rank === card.rank);
      return fail(same ? msg('You must take the card of equal value') : msg('Invalid capture'));
    }
    return { ok: true, move: { card, take } };
  },

  applyMove(s, { card, take }) {
    const seat = s.turn;
    const side = scopaSide(seat);
    const hands = s.hands.map((h, i) => (i === seat ? h.filter((c) => !sameCard(c, card)) : h));
    const lastPlay = s.deck.length === 0 && hands.every((h) => h.length === 0);
    let table: ScopaCard[];
    let captures = s.captures;
    let scope = s.scope;
    let lastTaker = s.lastTaker;
    let isScopa = false;
    if (take.length) {
      table = s.table.filter((c) => !take.some((t) => sameCard(t, c)));
      captures = captures.map((cs, i) => (i === side ? [...cs, card, ...take] : cs));
      lastTaker = side;
      isScopa = scopaCountsAsScopa(s.options, card, take, table, lastPlay);
      if (isScopa) scope = scope.map((n, i) => (i === side ? n + 1 : n));
    } else {
      table = [...s.table, card];
    }
    const last: ScopaLast = { seat, card, taken: take, scopa: isScopa };
    const next: ScopaState = {
      ...s,
      hands,
      table,
      captures,
      scope,
      lastTaker,
      last,
      turn: (seat + 1) % s.players.length,
    };

    if (!hands.every((h) => h.length === 0)) return next;
    if (s.deck.length) {
      const deck = s.deck.slice();
      return { ...next, deck, hands: hands.map(() => deck.splice(0, 3)) };
    }

    // End of hand: the remaining cards go to whoever captured last.
    if (lastTaker !== null && table.length) {
      captures = captures.map((cs, i) => (i === lastTaker ? [...cs, ...table] : cs));
      table = [];
    }
    const { sides, awards } = scopaScoreRound(captures, scope, s.options);
    const scores = s.scores.map((v, i) => v + sides[i].points);
    const summary: ScopaSummary = { round: s.round, sides, awards, scores };
    let match = s.match;
    let winner: number | null;
    let draw = false;
    if (s.options.mode === 'single') {
      winner = scopaHandWinner(sides.map((x) => x.points));
      draw = winner === null;
    } else if (match) {
      // A tied hand is void: nobody gets it and another one is played.
      match = recordHand(
        match,
        sides.map((x) => x.points),
      );
      summary.handWinner = match.hands[match.hands.length - 1].winner;
      summary.handsWon = match.wins;
      winner = matchWinner(match);
    } else {
      winner = scopaWinner(scores);
    }
    // Napola with all 10 coins: instant win, whatever the mode.
    const fullNapola = sides.findIndex((x) => x.napola === 10);
    if (fullNapola >= 0) [winner, draw] = [fullNapola, false];
    if (winner !== null || draw) return { ...next, table, captures, scores, summary, match, winner, draw };
    const round = s.round + 1;
    return {
      ...next,
      ...deal(s.players.length, round),
      captures: captures.map(() => []),
      scope: scope.map(() => 0),
      scores,
      match,
      round,
      lastTaker: null,
      summary,
    };
  },

  result(s): GameResult | null {
    if (s.draw) return { winners: [] };
    if (s.winner === null) return null;
    return { winners: s.players.filter((_, i) => scopaSide(i) === s.winner) };
  },

  participants: (s) => s.players,

  playerView(s, viewer): ScopaView {
    const { deck, hands, captures, ...pub } = s;
    const seat = viewer === null ? -1 : s.players.indexOf(viewer);
    return {
      ...pub,
      hand: seat >= 0 ? hands[seat] : null,
      seat: seat >= 0 ? seat : null,
      handCounts: hands.map((h) => h.length),
      deckCount: deck.length,
      captureCounts: captures.map((c) => c.length),
    };
  },
};

export const scopa: TurnBasedGame<ScopaState, ScopaMove | EarlyEndMove> = withEarlyEnd(rules, {
  active: (s) => s.players,
  // The hand can't go on without a player's cards: the other side wins.
  resign: (s, player) => ({ ...s, winner: 1 - scopaSide(s.players.indexOf(player)) }),
  draw: (s) => ({ ...s, draw: true }),
  resignEnds: () => true,
});

export const scopaView = (s: ScopaState, viewer: PlayerId | null) => scopa.playerView!(s, viewer) as ScopaView;

export const scopaCurrent = (v: ScopaPublic) => (scopaOver(v) ? null : v.players[v.turn]);

/** Value of a card for the CPU: how much it's worth having it among the captures. */
function worth(c: ScopaCard, opts: Partial<ScopaOptions>): number {
  return (
    1 +
    (c.suit === 'coins' ? (opts.napola && c.rank <= 3 ? 6 : 2) : 0) +
    (isSettebello(c) ? 20 : 0) +
    (c.rank === 7 ? 4 : c.rank === 6 ? 2 : c.rank === 1 ? 1 : 0)
  );
}

/**
 * CPU move: sees only its own hand and the table. Prefers scope (sweeps), the
 * settebello and coins; if it can't capture, avoids leaving a scopa.
 */
export function scopaCpuMove(v: ScopaView): ScopaMove {
  const hand = v.hand ?? [];
  const lastPlay = v.deckCount === 0 && v.handCounts.reduce((a, b) => a + b, 0) === 1;
  let best: { move: ScopaMove; score: number } | null = null;
  for (const card of hand) {
    const options = scopaCaptureOptions(v.table, card, v.options);
    const moves: ScopaCard[][] = options.length ? [...options] : [[]];
    if (options.length && v.options.optionalCapture) moves.push([]);
    const w = (c: ScopaCard) => worth(c, v.options);
    for (const take of moves) {
      let score: number;
      const rest = take.length ? v.table.filter((c) => !take.some((t) => sameCard(t, c))) : [...v.table, card];
      if (take.length) {
        score = 10 + w(card) + take.reduce((a, c) => a + w(c) + 1, 0);
        if (scopaCountsAsScopa(v.options, card, take, rest, lastPlay)) score += 100;
      } else {
        score = -w(card) * 2 - card.rank * 0.1;
      }
      // Table easy to sweep for whoever plays next.
      const sum = rest.reduce((a, c) => a + c.rank, 0);
      if (rest.length && sum <= 10 && !lastPlay) score -= 25;
      const aceSweepable = v.options.aceTakesAll && v.options.aceScopa && !rest.some((c) => c.rank === 1);
      if (rest.length && aceSweepable && !lastPlay) score -= 15;
      if (rest.some(isSettebello)) score -= 8;
      score += Math.random() * 0.5;
      if (!best || score > best.score) best = { move: { card, take }, score };
    }
  }
  return best!.move;
}
