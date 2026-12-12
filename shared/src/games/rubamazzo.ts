import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';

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

export type RubamazzoMove =
  | { card: Card; action: 'steal'; from: number }
  | { card: Card; action: 'take'; target: Card }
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
}

export const rubamazzoBoard = (s: RubamazzoState): RubamazzoBoard => ({
  table: s.table,
  tops: s.piles.map((p) => p[p.length - 1] ?? null),
  turn: s.turn,
});

export const rubamazzoViewBoard = (v: RubamazzoView): RubamazzoBoard => ({
  table: v.table,
  tops: v.piles.map((p) => p.top),
  turn: v.turn,
});

/**
 * Mosse possibili con una carta: rubare ha la precedenza, poi prendere dal
 * tavolo (solo una carta di pari valore), altrimenti la carta resta in tavola.
 */
export function rubamazzoOptions(b: RubamazzoBoard, card: Card): RubamazzoMove[] {
  const rank = cardRank(card);
  const steals = b.tops.flatMap((top, i) =>
    i !== b.turn && top !== null && cardRank(top) === rank ? [{ card, action: 'steal' as const, from: i }] : [],
  );
  if (steals.length) return steals;
  const takes = b.table.flatMap((t) => (cardRank(t) === rank ? [{ card, action: 'take' as const, target: t }] : []));
  if (takes.length) return takes;
  return [{ card, action: 'drop' }];
}

export function shuffledDeck(): Card[] {
  const deck = Array.from({ length: 40 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const isOver = (s: RubamazzoState) => s.deck.length === 0 && s.hands.every((h) => h.length === 0);

const fail = (error: string): MoveCheck<RubamazzoMove> => ({ ok: false, error });

const isCard = (c: unknown): c is Card => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < 40;

export const rubamazzo: TurnBasedGame<RubamazzoState, RubamazzoMove> = {
  id: 'rubamazzo',
  minPlayers: 2,
  maxPlayers: 4,

  setup: (players) => {
    const list = players.slice(0, 4);
    const deck = shuffledDeck();
    const table = deck.splice(0, TABLE_SIZE);
    const hands = list.map(() => deck.splice(0, HAND_SIZE));
    return { players: list, hands, deck, table, piles: list.map(() => []), turn: 0, last: null, moves: 0 };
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
    if (options[0].action === 'steal') return fail('Con questa carta devi rubare un mazzetto');
    if (options[0].action === 'take') return fail('Con questa carta devi prendere dal tavolo');
    return fail('Questa carta resta in tavola');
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
