import type { GameOption, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';

export const BRISCOLA_SUITS = ['coppe', 'denari', 'spade', 'bastoni'] as const;
export type BriscolaSuit = (typeof BRISCOLA_SUITS)[number];
/** 1 = Asso, 2–7 = numeri, 8 = Fante, 9 = Cavallo, 10 = Re. */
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
  /** Mazzo coperto: si pesca dalla fine, deck[0] è la briscola scoperta. */
  deck: BriscolaCard[];
  briscola: BriscolaCard;
  table: Play[];
  turn: number;
  /** Carte prese da ogni giocatore. */
  taken: BriscolaCard[][];
  lastTrick: { plays: Play[]; winner: number } | null;
  tricks: number;
  /** Variante: punti delle prese visibili durante la partita. */
  showPoints: boolean;
}

export interface BriscolaMove {
  card: BriscolaCard;
}

/**
 * Quello che vede un giocatore (o lo spettatore, `me === -1`): la propria
 * mano, il numero di carte degli altri e del mazzo, la briscola. I punti
 * delle prese si scoprono a fine partita, o sempre con la variante `showPoints`.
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
  /** Punti per squadra (indice = squadra): a fine partita o con `showPoints`. */
  points: number[] | null;
}

export const BRISCOLA_VALUES: Record<BriscolaRank, number> = { 1: 11, 2: 0, 3: 10, 4: 0, 5: 0, 6: 0, 7: 0, 8: 2, 9: 3, 10: 4 };
const STRENGTH: Record<BriscolaRank, number> = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };

export const cardValue = (c: BriscolaCard) => BRISCOLA_VALUES[c.rank];
export const sameBriscolaCard = (a: BriscolaCard, b: BriscolaCard) => a.suit === b.suit && a.rank === b.rank;
/** Squadra di un giocatore: in 2 ognuno per sé, in 4 il 1° col 3° e il 2° col 4°. */
export const teamOf = (player: number) => player % 2;
export const teamCount = (players: number) => Math.min(players, 2);

export function newBriscolaDeck(): BriscolaCard[] {
  return BRISCOLA_SUITS.flatMap((suit) => Array.from({ length: 10 }, (_, i) => ({ suit, rank: (i + 1) as BriscolaRank })));
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Chi prende: la briscola più alta, altrimenti la più alta del seme di uscita. */
export function trickWinner(plays: Play[], trump: BriscolaSuit): number {
  let best = plays[0];
  for (const p of plays.slice(1)) {
    const beats =
      p.card.suit === best.card.suit
        ? STRENGTH[p.card.rank] > STRENGTH[best.card.rank]
        : p.card.suit === trump;
    if (beats) best = p;
  }
  return best.player;
}

export function teamPoints(taken: BriscolaCard[][]): number[] {
  const pts = Array<number>(teamCount(taken.length)).fill(0);
  taken.forEach((cards, i) => (pts[teamOf(i)] += cards.reduce((s, c) => s + cardValue(c), 0)));
  return pts;
}

const isOver = (s: BriscolaState) => s.table.length === 0 && s.hands.every((h) => h.length === 0);

export const BRISCOLA_PLAYERS_ERROR = 'La Briscola si gioca in 2 oppure in 4 (a coppie)';

export const BRISCOLA_OPTIONS: readonly GameOption[] = [
  {
    id: 'showPoints',
    label: 'Punti visibili',
    description: 'Mostra i punti presi durante la partita.',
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

  setup(players, options) {
    if (players.length !== 2 && players.length !== 4) throw new Error(BRISCOLA_PLAYERS_ERROR);
    const deck = shuffle(newBriscolaDeck());
    const hands = players.map(() => deck.splice(deck.length - 3, 3));
    return {
      players: [...players],
      hands,
      deck,
      briscola: deck[0],
      table: [],
      turn: 0,
      taken: players.map(() => []),
      lastTrick: null,
      tricks: 0,
      showPoints: options?.showPoints === true,
    };
  },

  currentPlayer: (s) => (isOver(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (isOver(s)) return fail('La partita è finita');
    if (s.players[s.turn] !== player) return fail('Non è il tuo turno');
    const card = typeof move === 'object' && move !== null ? (move as { card?: unknown }).card : undefined;
    if (typeof card !== 'object' || card === null) return fail('Mossa non valida');
    const { suit, rank } = card as { suit?: unknown; rank?: unknown };
    if (!BRISCOLA_SUITS.includes(suit as BriscolaSuit) || typeof rank !== 'number' || !Number.isInteger(rank) || rank < 1 || rank > 10) {
      return fail('Carta non valida');
    }
    const c = { suit: suit as BriscolaSuit, rank: rank as BriscolaRank };
    if (!s.hands[s.turn].some((h) => sameBriscolaCard(h, c))) return fail('Non hai questa carta');
    return { ok: true, move: { card: c } };
  },

  applyMove(s, { card }) {
    const hands = s.hands.map((h, i) => (i === s.turn ? h.filter((c) => !sameBriscolaCard(c, card)) : h));
    const table = [...s.table, { player: s.turn, card }];
    const n = s.players.length;
    if (table.length < n) return { ...s, hands, table, turn: (s.turn + 1) % n };

    // Presa completa: chi vince raccoglie, poi si pesca a partire da lui.
    const winner = trickWinner(table, s.briscola.suit);
    const taken = s.taken.map((t, i) => (i === winner ? [...t, ...table.map((p) => p.card)] : t));
    const deck = s.deck.slice();
    for (let k = 0; k < n && deck.length > 0; k++) {
      const p = (winner + k) % n;
      hands[p] = [...hands[p], deck.pop()!];
    }
    return { ...s, hands, deck, table: [], turn: winner, taken, lastTrick: { plays: table, winner }, tricks: s.tricks + 1 };
  },

  result(s): GameResult | null {
    if (!isOver(s)) return null;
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
  };
}

/** Mossa del computer: usa solo quello che può vedere un giocatore. */
export function briscolaCpuMove(v: BriscolaView): BriscolaCard {
  const hand = v.hand ?? [];
  const trump = v.briscola.suit;
  const n = v.players.length;
  // Costo di giocare una carta: prima i punti, poi le briscole, poi la forza.
  const cost = (c: BriscolaCard) => cardValue(c) * 10 + (c.suit === trump ? 25 : 0) + STRENGTH[c.rank];
  const cheapest = (cards: BriscolaCard[]) => cards.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const richest = (cards: BriscolaCard[]) =>
    cards.reduce((a, b) => (cardValue(b) > cardValue(a) || (cardValue(b) === cardValue(a) && cost(b) < cost(a)) ? b : a));

  if (v.table.length === 0) return cheapest(hand);

  const current = trickWinner(v.table, trump);
  const last = v.table.length === n - 1;
  const onTable = v.table.reduce((s, p) => s + cardValue(p.card), 0);

  // Il compagno sta prendendo: se sono ultimo carico, altrimenti liscio.
  if (teamOf(current) === teamOf(v.me)) {
    const loads = hand.filter((c) => c.suit !== trump && cardValue(c) > 0);
    return last && loads.length ? richest(loads) : cheapest(hand);
  }

  const winning = hand.filter((c) => trickWinner([...v.table, { player: v.me, card: c }], trump) === v.me);
  const sameSuit = winning.filter((c) => c.suit !== trump);
  if (sameSuit.length) return richest(sameSuit);
  const trumps = winning.filter((c) => c.suit === trump);
  // Si taglia solo se ne vale la pena, o se a fine mazzo resta solo briscola.
  if (trumps.length && (onTable >= 10 || (onTable >= 3 && v.deckCount === 0) || trumps.length === hand.length)) {
    return cheapest(trumps);
  }
  return cheapest(hand);
}
