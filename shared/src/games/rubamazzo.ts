import { cleanOptions, type GameOption, type GameOptions, type GameResult, type MoveCheck, type PlayerId, type TurnBasedGame } from '../game';

/**
 * Carta del mazzo da 40: un numero da 0 a 39.
 * Seme = Math.floor(carta / 10), valore = carta % 10 + 1 (8 fante, 9 cavallo, 10 re).
 */
export type Card = number;

export const SUITS = ['denari', 'coppe', 'spade', 'bastoni'] as const;
export type Suit = (typeof SUITS)[number];

export const cardRank = (c: Card) => (c % 10) + 1;
export const cardSuit = (c: Card): Suit => SUITS[Math.floor(c / 10)];

const HAND_SIZE = 3;
const TABLE_SIZE = 4;

/** Varianti di regola scelte nella stanza. */
export interface RubamazzoRules {
  mustSteal: boolean;
  mustTake: boolean;
  ownPile: boolean;
  redealTable: boolean;
}

export const RUBAMAZZO_OPTIONS = [
  {
    id: 'mustSteal',
    label: 'Furto obbligatorio',
    description: 'Se la carta può rubare un mazzetto, devi rubarlo.',
    default: true,
  },
  {
    id: 'mustTake',
    label: 'Presa obbligatoria',
    description: 'Se la carta può prendere dal tavolo, non puoi lasciarla in tavola.',
    default: true,
  },
  {
    id: 'ownPile',
    label: 'Gioca sul tuo mazzetto',
    description: 'Con una carta uguale alla cima del tuo mazzetto puoi metterla sopra: va sul tuo mazzetto insieme alla carta dello stesso valore.',
    default: false,
  },
  {
    id: 'redealTable',
    label: 'Tavolo ridistribuito',
    description: 'Se in tavola escono 3 o 4 carte dello stesso valore, si rimescola e si ridistribuisce.',
    default: false,
  },
] as const satisfies readonly GameOption[];

export const RUBAMAZZO_DEFAULT_RULES: RubamazzoRules = { mustSteal: true, mustTake: true, ownPile: false, redealTable: false };

const toRules = (o?: GameOptions): RubamazzoRules => cleanOptions(RUBAMAZZO_OPTIONS, o) as unknown as RubamazzoRules;

export type RubamazzoMove =
  | { card: Card; action: 'steal'; from: number }
  | { card: Card; action: 'take'; target: Card }
  /** Sul proprio mazzetto (variante `ownPile`). */
  | { card: Card; action: 'own' }
  | { card: Card; action: 'drop' };

/** Ultima giocata, pubblica: serve all'interfaccia per mostrarla e animarla. */
export interface RubamazzoLast {
  player: number;
  card: Card;
  action: RubamazzoMove['action'];
  /** Furto: giocatore derubato. */
  from?: number;
  /** Presa: carta presa dal tavolo. */
  target?: Card;
  /** Carte finite nel mazzetto con questa mossa (giocata compresa). */
  count: number;
}

export interface RubamazzoState {
  players: PlayerId[];
  rules: RubamazzoRules;
  hands: Card[][];
  deck: Card[];
  table: Card[];
  /** Mazzetti: l'ultima carta è quella in cima, scoperta. */
  piles: Card[][];
  turn: number;
  last: RubamazzoLast | null;
  /** Mosse giocate: cambia a ogni giocata, serve ad animare. */
  moves: number;
}

/** Ciò che un giocatore (o uno spettatore) può vedere. */
export interface RubamazzoView {
  players: PlayerId[];
  rules: RubamazzoRules;
  /** Mano di chi guarda; null per lo spettatore. */
  hand: Card[] | null;
  handCounts: number[];
  deckCount: number;
  table: Card[];
  piles: { count: number; top: Card | null }[];
  turn: number;
  last: RubamazzoLast | null;
  moves: number;
  finished: boolean;
}

/** Il minimo per calcolare le mosse possibili (vale sia per lo stato che per la vista). */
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
 * Mosse possibili con una carta. Con le regole di base rubare ha la
 * precedenza, poi prendere dal tavolo (solo una carta di pari valore),
 * altrimenti la carta resta in tavola; le varianti allentano gli obblighi.
 */
export function rubamazzoOptions(b: RubamazzoBoard, card: Card): RubamazzoMove[] {
  const rank = cardRank(card);
  const same = (c: Card | null) => c !== null && cardRank(c) === rank;
  const steals: RubamazzoMove[] = b.tops.flatMap((top, i) => (i !== b.turn && same(top) ? [{ card, action: 'steal' as const, from: i }] : []));
  if (b.rules.mustSteal && steals.length) return steals;
  const own: RubamazzoMove[] = b.rules.ownPile && same(b.tops[b.turn]) ? [{ card, action: 'own' }] : [];
  const takes: RubamazzoMove[] = b.table.flatMap((t) => (same(t) ? [{ card, action: 'take' as const, target: t }] : []));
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

/** Tre o più carte dello stesso valore. */
export function hasTriple(cards: Card[]): boolean {
  const counts = new Map<number, number>();
  for (const c of cards) counts.set(cardRank(c), (counts.get(cardRank(c)) ?? 0) + 1);
  return [...counts.values()].some((n) => n >= 3);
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
    let deck: Card[];
    let table: Card[];
    do {
      deck = shuffledDeck();
      table = deck.splice(0, TABLE_SIZE);
    } while (rules.redealTable && hasTriple(table));
    const hands = list.map(() => deck.splice(0, HAND_SIZE));
    return { players: list, rules, hands, deck, table, piles: list.map(() => []), turn: 0, last: null, moves: 0 };
  },

  currentPlayer: (s) => (isOver(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (isOver(s)) return fail('La partita è finita');
    if (s.players[s.turn] !== player) return fail('Non è il tuo turno');
    if (typeof move !== 'object' || move === null) return fail('Mossa non valida');
    const m = move as { card?: unknown; action?: unknown; from?: unknown; target?: unknown };
    if (!isCard(m.card) || !s.hands[s.turn].includes(m.card)) return fail('Non hai questa carta');
    const options = rubamazzoOptions(rubamazzoBoard(s), m.card);
    const chosen = options.find(
      (o) =>
        o.action === m.action &&
        (o.action !== 'steal' || o.from === m.from) &&
        (o.action !== 'take' || o.target === m.target),
    );
    if (chosen) return { ok: true, move: chosen };
    // Spiega perché la mossa non vale.
    if (!options.some((o) => o.action === 'drop')) {
      return fail(options.every((o) => o.action === 'steal') ? 'Con questa carta devi rubare un mazzetto' : 'Con questa carta devi prendere');
    }
    return fail('Mossa non possibile con questa carta');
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

    // Mani vuote: si ridistribuisce dal mazzo.
    if (hands.every((h) => h.length === 0) && deck.length > 0) {
      deck = deck.slice();
      for (let i = 0; i < hands.length; i++) hands[i] = deck.splice(0, HAND_SIZE);
    }

    return { ...s, hands, deck, table, piles, turn: (me + 1) % s.players.length, last, moves: s.moves + 1 };
  },

  result(s): GameResult | null {
    if (!isOver(s)) return null;
    const sizes = s.piles.map((p) => p.length);
    const best = Math.max(...sizes);
    // Tutti pari: nessun vincitore. Altrimenti vincono tutti i primi.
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
    };
  },
};

/** Vincitori calcolati dalla vista (stessa regola di `result`). */
export function rubamazzoViewWinners(v: RubamazzoView): PlayerId[] | null {
  if (!v.finished) return null;
  const sizes = v.piles.map((p) => p.count);
  const best = Math.max(...sizes);
  if (sizes.every((n) => n === best)) return [];
  return v.players.filter((_, i) => sizes[i] === best);
}

/**
 * Mossa della CPU: usa solo ciò che vede (la sua mano, il tavolo, le cime dei
 * mazzetti). Ruba il mazzetto più grande; altrimenti prende; altrimenti scarta
 * la carta più "sicura", di cui ha già visto più copie.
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
      // La carta giocata finisce in cima (o in tavola): meglio se è di un valore già uscito.
      score += safety(card) + Math.random() * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = o;
      }
    }
  }
  return best!;
}
