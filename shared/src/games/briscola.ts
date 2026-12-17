import { msg } from '../i18n';
import type { GameOption, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { MATCH_OPTION, matchWinner, newMatch, recordHand, type MatchProgress } from './match';

export const BRISCOLA_SUITS = ['coppe', 'denari', 'spade', 'bastoni'] as const;
export type BriscolaSuit = (typeof BRISCOLA_SUITS)[number];
/** 1 = Ace, 2–7 = numbers, 8 = Jack (Fante), 9 = Knight (Cavallo), 10 = King (Re). */
export type BriscolaRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface BriscolaCard {
  suit: BriscolaSuit;
  rank: BriscolaRank;
}

export interface Play {
  player: number;
  card: BriscolaCard;
}

export interface BriscolaState {
  players: PlayerId[];
  hands: BriscolaCard[][];
  /** Face-down deck: draw from the end, deck[0] is the face-up trump. */
  deck: BriscolaCard[];
  briscola: BriscolaCard;
  table: Play[];
  turn: number;
  /** Cards taken by each player. */
  taken: BriscolaCard[][];
  lastTrick: { plays: Play[]; winner: number } | null;
  tricks: number;
  /** Variant: points of the taken cards visible during the game. */
  showPoints: boolean;
  /** "Best of 3" match (per team); missing for a single hand. */
  match?: MatchProgress;
}

export interface BriscolaMove {
  card: BriscolaCard;
}

/**
 * What a player (or the spectator, `me === -1`) sees: their own hand, the
 * number of cards of the others and of the deck, the trump. The points of
 * the taken cards are revealed at the end, or always with the `showPoints` variant.
 */
export interface BriscolaView {
  players: PlayerId[];
  me: number;
  hand: BriscolaCard[] | null;
  handCounts: number[];
  deckCount: number;
  briscola: BriscolaCard;
  table: Play[];
  turn: number;
  takenCounts: number[];
  lastTrick: { plays: Play[]; winner: number } | null;
  tricks: number;
  over: boolean;
  /** Points per team (index = team): at the end of the game or with `showPoints`. */
  points: number[] | null;
  match?: MatchProgress;
}

export const BRISCOLA_VALUES: Record<BriscolaRank, number> = {
  1: 11,
  2: 0,
  3: 10,
  4: 0,
  5: 0,
  6: 0,
  7: 0,
  8: 2,
  9: 3,
  10: 4,
};
const STRENGTH: Record<BriscolaRank, number> = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };

export const cardValue = (c: BriscolaCard) => BRISCOLA_VALUES[c.rank];
export const sameBriscolaCard = (a: BriscolaCard, b: BriscolaCard) => a.suit === b.suit && a.rank === b.rank;
/** A player's team: with 2 each on their own, with 4 the 1st with the 3rd and the 2nd with the 4th. */
export const teamOf = (player: number) => player % 2;
export const teamCount = (players: number) => Math.min(players, 2);

export function newBriscolaDeck(): BriscolaCard[] {
  return BRISCOLA_SUITS.flatMap((suit) =>
    Array.from({ length: 10 }, (_, i) => ({ suit, rank: (i + 1) as BriscolaRank })),
  );
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Who takes the trick: the highest trump, otherwise the highest of the led suit. */
export function trickWinner(plays: Play[], trump: BriscolaSuit): number {
  let best = plays[0];
  for (const p of plays.slice(1)) {
    const beats =
      p.card.suit === best.card.suit ? STRENGTH[p.card.rank] > STRENGTH[best.card.rank] : p.card.suit === trump;
    if (beats) best = p;
  }
  return best.player;
}

export function teamPoints(taken: BriscolaCard[][]): number[] {
  const pts = Array<number>(teamCount(taken.length)).fill(0);
  taken.forEach((cards, i) => (pts[teamOf(i)] += cards.reduce((s, c) => s + cardValue(c), 0)));
  return pts;
}

/** Deals a new hand; the `played`-th hand (from 0) is started by the next player in turn. */
function deal(players: number, played: number): Omit<BriscolaState, 'players' | 'showPoints' | 'match'> {
  const deck = shuffle(newBriscolaDeck());
  const hands = Array.from({ length: players }, () => deck.splice(deck.length - 3, 3));
  return {
    hands,
    deck,
    briscola: deck[0],
    table: [],
    turn: played % players,
    taken: hands.map(() => []),
    lastTrick: null,
    tricks: 0,
  };
}

const isOver = (s: BriscolaState) => s.table.length === 0 && s.hands.every((h) => h.length === 0);

export const BRISCOLA_PLAYERS_ERROR = msg('La Briscola si gioca in 2 oppure in 4 (a coppie)');

export const BRISCOLA_OPTIONS: readonly GameOption[] = [
  MATCH_OPTION,
  {
    id: 'showPoints',
    label: msg('Punti visibili'),
    description: msg('Mostra i punti presi durante la partita.'),
    default: false,
  },
];

const fail = (error: string): MoveCheck<BriscolaMove> => ({ ok: false, error });

export const briscola: TurnBasedGame<BriscolaState, BriscolaMove> = {
  id: 'briscola',
  minPlayers: 2,
  maxPlayers: 4,

  options: BRISCOLA_OPTIONS,
  checkPlayers: (count) => (count === 2 || count === 4 ? null : BRISCOLA_PLAYERS_ERROR),
  teams: (count) => (count === 4 ? [0, 1, 0, 1].map(teamOf) : null),

  setup(players, options) {
    if (players.length !== 2 && players.length !== 4) throw new Error(BRISCOLA_PLAYERS_ERROR);
    const match = newMatch(options, teamCount(players.length));
    return {
      players: [...players],
      ...deal(players.length, 0),
      showPoints: options?.showPoints === true,
      ...(match && { match }),
    };
  },

  currentPlayer: (s) => (isOver(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (isOver(s)) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    const card = typeof move === 'object' && move !== null ? (move as { card?: unknown }).card : undefined;
    if (typeof card !== 'object' || card === null) return fail(msg('Mossa non valida'));
    const { suit, rank } = card as { suit?: unknown; rank?: unknown };
    if (
      !BRISCOLA_SUITS.includes(suit as BriscolaSuit) ||
      typeof rank !== 'number' ||
      !Number.isInteger(rank) ||
      rank < 1 ||
      rank > 10
    ) {
      return fail(msg('Carta non valida'));
    }
    const c = { suit: suit as BriscolaSuit, rank: rank as BriscolaRank };
    if (!s.hands[s.turn].some((h) => sameBriscolaCard(h, c))) return fail(msg('Non hai questa carta'));
    return { ok: true, move: { card: c } };
  },

  applyMove(s, { card }) {
    const hands = s.hands.map((h, i) => (i === s.turn ? h.filter((c) => !sameBriscolaCard(c, card)) : h));
    const table = [...s.table, { player: s.turn, card }];
    const n = s.players.length;
    if (table.length < n) return { ...s, hands, table, turn: (s.turn + 1) % n };

    // Trick complete: the winner collects it, then everyone draws starting from them.
    const winner = trickWinner(table, s.briscola.suit);
    const taken = s.taken.map((t, i) => (i === winner ? [...t, ...table.map((p) => p.card)] : t));
    const deck = s.deck.slice();
    for (let k = 0; k < n && deck.length > 0; k++) {
      const p = (winner + k) % n;
      hands[p] = [...hands[p], deck.pop()!];
    }
    const next = {
      ...s,
      hands,
      deck,
      table: [],
      turn: winner,
      taken,
      lastTrick: { plays: table, winner },
      tricks: s.tricks + 1,
    };
    if (!s.match || !isOver(next)) return next;

    // "Best of 3": record the hand, then deal the next one (started by the next player) until a team wins 2.
    const match = recordHand(s.match, teamPoints(taken));
    if (matchWinner(match) !== null) return { ...next, match };
    return { ...next, ...deal(n, match.hands.length), match };
  },

  result(s): GameResult | null {
    if (!isOver(s)) return null;
    if (s.match) {
      const team = matchWinner(s.match);
      return team === null ? null : { winners: s.players.filter((_, i) => teamOf(i) === team) };
    }
    const pts = teamPoints(s.taken);
    const best = pts.findIndex((p) => p > 60);
    if (best < 0) return { winners: [] };
    return { winners: s.players.filter((_, i) => teamOf(i) === best) };
  },

  participants: (s) => s.players,

  playerView: (s, viewer) => briscolaView(s, viewer),
};

export function briscolaView(s: BriscolaState, viewer: PlayerId | null): BriscolaView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const over = isOver(s);
  return {
    players: s.players,
    me,
    hand: me >= 0 ? s.hands[me] : null,
    handCounts: s.hands.map((h) => h.length),
    deckCount: s.deck.length,
    briscola: s.briscola,
    table: s.table,
    turn: s.turn,
    takenCounts: s.taken.map((t) => t.length),
    lastTrick: s.lastTrick,
    tricks: s.tricks,
    over,
    points: over || s.showPoints ? teamPoints(s.taken) : null,
    ...(s.match && { match: s.match }),
  };
}

/** Computer move: uses only what a player can see. */
export function briscolaCpuMove(v: BriscolaView): BriscolaCard {
  const hand = v.hand ?? [];
  const trump = v.briscola.suit;
  const n = v.players.length;
  // Cost of playing a card: points first, then trumps, then strength.
  const cost = (c: BriscolaCard) => cardValue(c) * 10 + (c.suit === trump ? 25 : 0) + STRENGTH[c.rank];
  const cheapest = (cards: BriscolaCard[]) => cards.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const richest = (cards: BriscolaCard[]) =>
    cards.reduce((a, b) =>
      cardValue(b) > cardValue(a) || (cardValue(b) === cardValue(a) && cost(b) < cost(a)) ? b : a,
    );

  if (v.table.length === 0) return cheapest(hand);

  const current = trickWinner(v.table, trump);
  const last = v.table.length === n - 1;
  const onTable = v.table.reduce((s, p) => s + cardValue(p.card), 0);

  // Partner is taking the trick: if I'm last, play points, otherwise play a low card.
  if (teamOf(current) === teamOf(v.me)) {
    const loads = hand.filter((c) => c.suit !== trump && cardValue(c) > 0);
    return last && loads.length ? richest(loads) : cheapest(hand);
  }

  const winning = hand.filter((c) => trickWinner([...v.table, { player: v.me, card: c }], trump) === v.me);
  const sameSuit = winning.filter((c) => c.suit !== trump);
  if (sameSuit.length) return richest(sameSuit);
  const trumps = winning.filter((c) => c.suit === trump);
  // Trump only if it's worth it, or if only trumps are left at the end of the deck.
  if (trumps.length && (onTable >= 10 || (onTable >= 3 && v.deckCount === 0) || trumps.length === hand.length)) {
    return cheapest(trumps);
  }
  return cheapest(hand);
}
