import { msg } from '../i18n';
import {
  cleanOptions,
  type GameOption,
  type GameOptions,
  type GameResult,
  type MoveCheck,
  type PlayerId,
  type TurnBasedGame,
} from '../game';
import { MATCH_OPTION, matchWinner, newMatch, recordHand, type MatchProgress } from './match';

/**
 * Card of the 40-card deck: a number from 0 to 39.
 * Suit = Math.floor(card / 10), value = card % 10 + 1 (8 jack, 9 knight, 10 king).
 */
export type Card = number;

export const SUITS = ['denari', 'coppe', 'spade', 'bastoni'] as const;
export type Suit = (typeof SUITS)[number];

export const cardRank = (c: Card) => (c % 10) + 1;
export const cardSuit = (c: Card): Suit => SUITS[Math.floor(c / 10)];

const HAND_SIZE = 3;
const TABLE_SIZE = 4;

/** Rule variants chosen in the room. */
export interface RubamazzoRules {
  mustSteal: boolean;
  mustTake: boolean;
  ownPile: boolean;
  redealTable: boolean;
}

export const RUBAMAZZO_OPTIONS = [
  MATCH_OPTION,
  {
    id: 'mustSteal',
    label: msg('Furto obbligatorio'),
    description: msg('Se la carta può rubare un mazzetto, devi rubarlo.'),
    default: true,
  },
  {
    id: 'mustTake',
    label: msg('Presa obbligatoria'),
    description: msg('Se la carta può prendere dal tavolo, non puoi lasciarla in tavola.'),
    default: true,
  },
  {
    id: 'ownPile',
    label: msg('Gioca sul tuo mazzetto'),
    description: msg(
      'Con una carta uguale alla cima del tuo mazzetto puoi metterla sopra: va sul tuo mazzetto insieme alla carta dello stesso valore.',
    ),
    default: false,
  },
  {
    id: 'redealTable',
    label: msg('Tavolo ridistribuito'),
    description: msg('Se in tavola escono 3 o 4 carte dello stesso valore, si rimescola e si ridistribuisce.'),
    default: false,
  },
] as const satisfies readonly GameOption[];

export const RUBAMAZZO_DEFAULT_RULES: RubamazzoRules = {
  mustSteal: true,
  mustTake: true,
  ownPile: false,
  redealTable: false,
};

function toRules(o?: GameOptions): RubamazzoRules {
  const { mustSteal, mustTake, ownPile, redealTable } = cleanOptions(RUBAMAZZO_OPTIONS, o) as unknown as RubamazzoRules;
  return { mustSteal, mustTake, ownPile, redealTable };
}

export type RubamazzoMove =
  | { card: Card; action: 'steal'; from: number }
  | { card: Card; action: 'take'; target: Card }
  /** Onto one's own pile (`ownPile` variant). */
  | { card: Card; action: 'own' }
  | { card: Card; action: 'drop' };

/** Last play, public: used by the UI to show and animate it. */
export interface RubamazzoLast {
  player: number;
  card: Card;
  action: RubamazzoMove['action'];
  /** Steal: player robbed. */
  from?: number;
  /** Capture: card taken from the table. */
  target?: Card;
  /** Cards added to the pile with this move (played card included). */
  count: number;
}

export interface RubamazzoState {
  players: PlayerId[];
  rules: RubamazzoRules;
  hands: Card[][];
  deck: Card[];
  table: Card[];
  /** Piles: the last card is the one on top, face up. */
  piles: Card[][];
  turn: number;
  last: RubamazzoLast | null;
  /** Moves played: changes on every play, used to animate. */
  moves: number;
  /** "Best of 3" match (per player); missing for a single hand. */
  match?: MatchProgress;
}

/** What a player (or a spectator) can see. */
export interface RubamazzoView {
  players: PlayerId[];
  rules: RubamazzoRules;
  /** Hand of the viewer; null for the spectator. */
  hand: Card[] | null;
  handCounts: number[];
  deckCount: number;
  table: Card[];
  piles: { count: number; top: Card | null }[];
  turn: number;
  last: RubamazzoLast | null;
  moves: number;
  finished: boolean;
  match?: MatchProgress;
}

/** The minimum needed to compute the possible moves (works for both the state and the view). */
export interface RubamazzoBoard {
  table: Card[];
  tops: (Card | null)[];
  turn: number;
  rules: RubamazzoRules;
}

export const rubamazzoBoard = (s: RubamazzoState): RubamazzoBoard => ({
  rules: s.rules,
  table: s.table,
  tops: s.piles.map((p) => p[p.length - 1] ?? null),
  turn: s.turn,
});

export const rubamazzoViewBoard = (v: RubamazzoView): RubamazzoBoard => ({
  rules: v.rules,
  table: v.table,
  tops: v.piles.map((p) => p.top),
  turn: v.turn,
});

/**
 * Possible moves with a card. With the base rules stealing takes
 * precedence, then capturing from the table (only one card of equal value),
 * otherwise the card stays on the table; the variants relax the obligations.
 */
export function rubamazzoOptions(b: RubamazzoBoard, card: Card): RubamazzoMove[] {
  const rank = cardRank(card);
  const same = (c: Card | null) => c !== null && cardRank(c) === rank;
  const steals: RubamazzoMove[] = b.tops.flatMap((top, i) =>
    i !== b.turn && same(top) ? [{ card, action: 'steal' as const, from: i }] : [],
  );
  if (b.rules.mustSteal && steals.length) return steals;
  const own: RubamazzoMove[] = b.rules.ownPile && same(b.tops[b.turn]) ? [{ card, action: 'own' }] : [];
  const takes: RubamazzoMove[] = b.table.flatMap((t) =>
    same(t) ? [{ card, action: 'take' as const, target: t }] : [],
  );
  const captures = [...steals, ...own, ...takes];
  if (b.rules.mustTake && takes.length) return captures;
  return [...captures, { card, action: 'drop' }];
}

export function shuffledDeck(): Card[] {
  const deck = Array.from({ length: 40 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Three or more cards of the same value. */
export function hasTriple(cards: Card[]): boolean {
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(cardRank(c), (counts.get(cardRank(c)) ?? 0) + 1);
  return [...counts.values()].some((n) => n >= 3);
}

/** Deals a new hand; the `played`-th hand (from 0) is started by the next player in turn. */
function deal(
  players: number,
  rules: RubamazzoRules,
  played: number,
): Pick<RubamazzoState, 'hands' | 'deck' | 'table' | 'piles' | 'turn' | 'last'> {
  let deck: Card[];
  let table: Card[];
  do {
    deck = shuffledDeck();
    table = deck.splice(0, TABLE_SIZE);
  } while (rules.redealTable && hasTriple(table));
  const hands = Array.from({ length: players }, () => deck.splice(0, HAND_SIZE));
  return { hands, deck, table, piles: hands.map(() => []), turn: played % players, last: null };
}

const isOver = (s: RubamazzoState) => s.deck.length === 0 && s.hands.every((h) => h.length === 0);

const fail = (error: string): MoveCheck<RubamazzoMove> => ({ ok: false, error });

const isCard = (c: unknown): c is Card => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < 40;

export const rubamazzo: TurnBasedGame<RubamazzoState, RubamazzoMove> = {
  id: 'rubamazzo',
  minPlayers: 2,
  maxPlayers: 4,

  options: RUBAMAZZO_OPTIONS,

  setup: (players, options) => {
    const list = players.slice(0, 4);
    const rules = toRules(options);
    const match = newMatch(options, list.length);
    return { players: list, rules, ...deal(list.length, rules, 0), moves: 0, ...(match && { match }) };
  },

  currentPlayer: (s) => (isOver(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (isOver(s)) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as { card?: unknown; action?: unknown; from?: unknown; target?: unknown };
    if (!isCard(m.card) || !s.hands[s.turn].includes(m.card)) return fail(msg('Non hai questa carta'));
    const options = rubamazzoOptions(rubamazzoBoard(s), m.card);
    const chosen = options.find(
      (o) =>
        o.action === m.action &&
        (o.action !== 'steal' || o.from === m.from) &&
        (o.action !== 'take' || o.target === m.target),
    );
    if (chosen) return { ok: true, move: chosen };
    // Explain why the move is not valid.
    if (!options.some((o) => o.action === 'drop')) {
      return fail(
        options.every((o) => o.action === 'steal')
          ? msg('Con questa carta devi rubare un mazzetto')
          : msg('Con questa carta devi prendere'),
      );
    }
    return fail(msg('Mossa non possibile con questa carta'));
  },

  applyMove(s, move) {
    const me = s.turn;
    const hands = s.hands.map((h, i) => (i === me ? h.filter((c) => c !== move.card) : h));
    const piles = s.piles.slice();
    let table = s.table;
    let deck = s.deck;
    let last: RubamazzoLast;

    if (move.action === 'steal') {
      const stolen = piles[move.from];
      piles[move.from] = [];
      piles[me] = [...piles[me], ...stolen, move.card];
      last = { player: me, card: move.card, action: 'steal', from: move.from, count: stolen.length + 1 };
    } else if (move.action === 'own') {
      piles[me] = [...piles[me], move.card];
      last = { player: me, card: move.card, action: 'own', count: 1 };
    } else if (move.action === 'take') {
      table = table.filter((c) => c !== move.target);
      piles[me] = [...piles[me], move.target, move.card];
      last = { player: me, card: move.card, action: 'take', target: move.target, count: 2 };
    } else {
      table = [...table, move.card];
      last = { player: me, card: move.card, action: 'drop', count: 0 };
    }

    // Empty hands: deal again from the deck.
    if (hands.every((h) => h.length === 0) && deck.length > 0) {
      deck = deck.slice();
      for (let i = 0; i < hands.length; i++) hands[i] = deck.splice(0, HAND_SIZE);
    }

    const next = { ...s, hands, deck, table, piles, turn: (me + 1) % s.players.length, last, moves: s.moves + 1 };
    if (!s.match || !isOver(next)) return next;

    // "Best of 3": record the hand, then deal the next one (started by the next player) until someone wins 2.
    const match = recordHand(
      s.match,
      piles.map((p) => p.length),
    );
    if (matchWinner(match) !== null) return { ...next, match };
    return { ...next, ...deal(s.players.length, s.rules, match.hands.length), match };
  },

  result(s): GameResult | null {
    if (!isOver(s)) return null;
    if (s.match) {
      const winner = matchWinner(s.match);
      return winner === null ? null : { winners: [s.players[winner]] };
    }
    const sizes = s.piles.map((p) => p.length);
    const best = Math.max(...sizes);
    // All tied: no winner. Otherwise everyone in first place wins.
    if (sizes.every((n) => n === best)) return { winners: [] };
    return { winners: s.players.filter((_, i) => sizes[i] === best) };
  },

  participants: (s) => s.players,

  playerView(s, viewer): RubamazzoView {
    const i = viewer === null ? -1 : s.players.indexOf(viewer);
    return {
      players: s.players,
      rules: s.rules,
      hand: i >= 0 ? s.hands[i] : null,
      handCounts: s.hands.map((h) => h.length),
      deckCount: s.deck.length,
      table: s.table,
      piles: s.piles.map((p) => ({ count: p.length, top: p[p.length - 1] ?? null })),
      turn: s.turn,
      last: s.last,
      moves: s.moves,
      finished: isOver(s),
      ...(s.match && { match: s.match }),
    };
  },
};

/** Winners computed from the view (same rule as `result`). */
export function rubamazzoViewWinners(v: RubamazzoView): PlayerId[] | null {
  if (!v.finished) return null;
  const sizes = v.piles.map((p) => p.count);
  const best = Math.max(...sizes);
  if (sizes.every((n) => n === best)) return [];
  return v.players.filter((_, i) => sizes[i] === best);
}

/**
 * CPU move: uses only what it sees (its hand, the table, the tops of the
 * piles). Steals the biggest pile; otherwise captures; otherwise discards
 * the "safest" card, of which it has already seen the most copies.
 */
export function rubamazzoCpuMove(v: RubamazzoView): RubamazzoMove {
  const hand = v.hand ?? [];
  const board = rubamazzoViewBoard(v);
  const seen = new Map<number, number>();
  const see = (c: Card | null) => c !== null && seen.set(cardRank(c), (seen.get(cardRank(c)) ?? 0) + 1);
  [...hand, ...v.table, ...board.tops].forEach(see);
  const safety = (c: Card) => seen.get(cardRank(c)) ?? 0;

  let best: RubamazzoMove | null = null;
  let bestScore = -Infinity;
  for (const card of hand) {
    for (const o of rubamazzoOptions(board, card)) {
      let score: number;
      if (o.action === 'steal') score = 1000 + v.piles[o.from].count * 10;
      else if (o.action === 'take') score = 100;
      else if (o.action === 'own') score = 60;
      else score = 0;
      // The played card ends up on top (or on the table): better if its value has already come out.
      score += safety(card) + Math.random() * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = o;
      }
    }
  }
  return best!;
}
