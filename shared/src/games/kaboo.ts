import type { GameOption, GameOptions, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

/**
 * Kaboo: memory and bluff with 52 French cards and 2 jokers. Everyone has
 * face-down cards and only knows the ones they looked at; on your turn you
 * draw and keep or discard, using the powers of 7–8, 9–10 and J–Q. Whoever
 * thinks they have the lowest total calls "Kaboo!": the others play one last
 * turn, then the cards are revealed and the lowest total wins.
 */

/** Cards dealt to each player, in a 2×2 grid. */
export const KABOO_HAND = 4;
/** Cards each player may look at when the hand starts. */
export const KABOO_PEEKS = 2;
export const KABOO_PEEK_SECONDS = 5;
/** Time for the deal animation: the peek starts counting after it. */
export const KABOO_DEAL_MS = 1200;
/**
 * Pause the table makes between two turns, to follow the last move: the time
 * limit of a turn starts counting after it.
 */
export const KABOO_TURN_GAP_MS = 2150;
/** Pause on the scores between two hands (games to 50 or 100 points). */
export const KABOO_SCORE_SECONDS = 15;
export const KABOO_DECK_SIZE = 54;

/** Ranks: 0 = joker, 1 = ace, 11 = J, 12 = Q, 13 = K. */
export interface KabooCard {
  id: number;
  rank: number;
  /** 0 hearts, 1 diamonds (red), 2 spades, 3 clubs (black); null for jokers. */
  suit: number | null;
}

export type KabooLength = 'single' | '50' | '100';
/**
 * own: look at one of your cards; other: at an opponent's; swap: exchange two
 * cards; look: (black King variant) look at any card, then you may exchange two.
 */
export type KabooPower = 'own' | 'other' | 'swap' | 'look';

export interface KabooRules {
  length: KabooLength;
  /** Seconds per move, 0 = no limit. */
  timer: number;
  /** Variant: the black King lets you look at any card, then swap two. */
  king: boolean;
}

const LENGTH_OPTION: GameOption = {
  id: 'length',
  label: msg('Durata'),
  default: 'single',
  choices: [
    { value: 'single', label: msg('Mano secca') },
    { value: '50', label: msg('A punti: 50') },
    { value: '100', label: msg('A punti: 100') },
  ],
};

const TIMER_OPTION: GameOption = {
  id: 'timer',
  label: msg('Tempo'),
  default: 'none',
  choices: [
    { value: 'none', label: msg('Senza limiti') },
    { value: '15', label: msg('A tempo: 15 secondi per mossa') },
    { value: '20', label: msg('A tempo: 20 secondi per mossa') },
  ],
};

const KING_OPTION: GameOption = {
  id: 'king',
  label: msg('Re nero'),
  default: 'none',
  choices: [
    { value: 'none', label: msg('Senza potere') },
    { value: 'look', label: msg('Guarda una carta e scambia') },
  ],
};

export const KABOO_OPTIONS: readonly GameOption[] = [LENGTH_OPTION, TIMER_OPTION, KING_OPTION];

export interface KabooSlotRef {
  owner: number;
  slot: number;
}

export type KabooEvent =
  | { kind: 'draw'; player: number }
  | { kind: 'take'; player: number; card: KabooCard }
  | { kind: 'swap'; player: number; slot: number; card: KabooCard }
  | { kind: 'discard'; player: number; card: KabooCard; power: KabooPower | null }
  /** `card` is only in the view of whoever looked. */
  | { kind: 'peek'; player: number; owner: number; slot: number; card: KabooCard | null }
  | { kind: 'exchange'; player: number; a: KabooSlotRef; b: KabooSlotRef }
  | { kind: 'skip'; player: number }
  /** Quick discard: `ok` = it matched; otherwise `penalty` = a card was drawn. */
  | { kind: 'snap'; player: number; slot: number; card: KabooCard; ok: boolean; penalty: boolean }
  | { kind: 'kaboo'; player: number }
  | { kind: 'timeout'; player: number };

export type KabooPhase = 'peek' | 'play' | 'scored' | 'over';

export interface KabooState {
  players: PlayerId[];
  rules: KabooRules;
  /** Number of the hand, from 0. */
  hand: number;
  /** Points of the previous hands (games to 50 or 100). */
  totals: number[];
  /** Points of the hand just ended. */
  scores: number[] | null;
  phase: KabooPhase;
  /** Each player's cards; null = slot emptied by a quick discard. */
  slots: (KabooCard | null)[][];
  deck: KabooCard[];
  /** Discard pile: the last one is face up on top. */
  discard: KabooCard[];
  /** Slots each player looked at when the hand started. */
  peeked: number[][];
  /** Ids of the cards each player has seen (where they are is public): used by the CPU. */
  known: number[][];
  turn: number;
  /** Turns played in this hand. */
  turns: number;
  /** Card in the current player's hand, and where it came from. */
  drawn: KabooCard | null;
  drawnFrom: 'deck' | 'discard' | null;
  /** Power of the card just discarded, to use (or skip). */
  power: KabooPower | null;
  /** Who called "Kaboo!": their cards are locked. */
  caller: number | null;
  /** The top of the discard pile can be matched with a quick discard. */
  snapOpen: boolean;
  /** When the peek, the move or the pause on the scores ends. */
  deadline: number | null;
  last: KabooEvent | null;
  /** Grows on every change: useful to animate the UI. */
  seq: number;
  /** Indices of the winners at the end (empty = draw). */
  winners: number[] | null;
}

export type KabooMove =
  /** Initial peek at one of your cards. */
  | { type: 'look'; slot: number }
  | { type: 'draw' }
  /** Takes the top of the discard pile. */
  | { type: 'take' }
  | { type: 'kaboo' }
  /** Puts the card in hand in place of one of yours, which is discarded. */
  | { type: 'swap'; slot: number }
  /** Discards the card drawn from the deck (activating its power). */
  | { type: 'discard' }
  | { type: 'peek'; owner: number; slot: number }
  | { type: 'exchange'; a: KabooSlotRef; b: KabooSlotRef }
  | { type: 'skip' }
  /** Quick discard of one of your cards, even out of turn. */
  | { type: 'snap'; slot: number }
  /** Starts the next hand. */
  | { type: 'next' };

export const kabooIsRed = (c: KabooCard) => c.suit === 0 || c.suit === 1;

/** Joker −1, red King 0, ace 1, 2–10 their number, J, Q and black King 10. */
export function kabooValue(c: KabooCard): number {
  if (c.rank === 0) return -1;
  if (c.rank === 13) return kabooIsRed(c) ? 0 : 10;
  return Math.min(c.rank, 10);
}

/** Power of a card discarded right after drawing it from the deck. */
export function kabooPower(c: KabooCard, king = false): KabooPower | null {
  if (king && c.rank === 13 && !kabooIsRed(c)) return 'look';
  if (c.rank === 7 || c.rank === 8) return 'own';
  if (c.rank === 9 || c.rank === 10) return 'other';
  if (c.rank === 11 || c.rank === 12) return 'swap';
  return null;
}

/** 54 cards: 13 ranks in 4 suits and 2 jokers. */
export function kabooDeck(): KabooCard[] {
  const cards: Omit<KabooCard, 'id'>[] = [];
  for (let suit = 0; suit < 4; suit++) for (let rank = 1; rank <= 13; rank++) cards.push({ rank, suit });
  cards.push({ rank: 0, suit: null }, { rank: 0, suit: null });
  return cards.map((c, id) => ({ id, ...c }));
}

function shuffle<T>(list: T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const kabooTarget = (length: KabooLength) => (length === 'single' ? null : Number(length));

/** Sum of a player's cards. */
export const kabooScore = (slots: (KabooCard | null)[]) => slots.reduce((sum, c) => sum + (c ? kabooValue(c) : 0), 0);

/** Who has the lowest number; nobody (a draw) if everyone has the same. */
function lowest(values: number[]): number[] {
  const min = Math.min(...values);
  const best = values.flatMap((v, i) => (v === min ? [i] : []));
  return best.length === values.length ? [] : best;
}

const top = (s: KabooState) => s.discard[s.discard.length - 1] ?? null;
const moveDeadline = (s: KabooState, now: number) => (s.rules.timer ? now + s.rules.timer * 1000 : null);

/** Draws from the deck, reshuffling the discards under the top one if needed (mutates `s`). */
function drawCard(s: KabooState): KabooCard | null {
  if (s.deck.length === 0 && s.discard.length > 1) {
    s.deck = shuffle(s.discard.slice(0, -1));
    s.discard = s.discard.slice(-1);
  }
  return s.deck.pop() ?? null;
}

/** A card coming from the deck: nobody knows it, whatever they saw before. */
function forget(s: KabooState, card: KabooCard) {
  s.known = s.known.map((k) => k.filter((id) => id !== card.id));
}

/** A card everyone has seen. */
function reveal(s: KabooState, card: KabooCard) {
  s.known = s.known.map((k) => (k.includes(card.id) ? k : [...k, card.id]));
}

function learn(s: KabooState, player: number, card: KabooCard) {
  if (!s.known[player].includes(card.id)) s.known[player] = [...s.known[player], card.id];
}

/** Deals a new hand (mutates `s`). */
function deal(s: KabooState, now: number) {
  const n = s.players.length;
  const deck = shuffle(kabooDeck());
  s.slots = s.players.map(() => deck.splice(0, KABOO_HAND));
  s.discard = [deck.pop()!];
  s.deck = deck;
  s.peeked = s.players.map(() => []);
  s.known = s.players.map(() => []);
  reveal(s, s.discard[0]);
  s.phase = 'peek';
  s.turn = s.hand % n;
  s.turns = 0;
  s.drawn = null;
  s.drawnFrom = null;
  s.power = null;
  s.caller = null;
  s.snapOpen = false;
  s.scores = null;
  s.last = null;
  s.deadline = now + KABOO_DEAL_MS + KABOO_PEEK_SECONDS * 1000;
}

/** End of the hand: cards revealed and counted (mutates `s`). */
function finishHand(s: KabooState, now: number) {
  const scores = s.slots.map(kabooScore);
  s.scores = scores;
  s.snapOpen = false;
  s.drawn = null;
  s.drawnFrom = null;
  s.power = null;
  const target = kabooTarget(s.rules.length);
  if (target === null) {
    s.phase = 'over';
    s.winners = lowest(scores);
    s.deadline = null;
    return;
  }
  s.totals = s.totals.map((t, i) => t + scores[i]);
  if (s.totals.some((t) => t >= target)) {
    s.phase = 'over';
    s.winners = lowest(s.totals);
    s.deadline = null;
    return;
  }
  s.phase = 'scored';
  s.deadline = now + KABOO_SCORE_SECONDS * 1000;
}

/** Passes the turn; after "Kaboo!" the hand ends when it gets back to the caller. */
function endTurn(s: KabooState, now: number) {
  s.drawn = null;
  s.drawnFrom = null;
  s.power = null;
  s.turns++;
  const next = (s.turn + 1) % s.players.length;
  if (s.caller === next) {
    finishHand(s, now);
    return;
  }
  s.turn = next;
  s.deadline = s.rules.timer ? now + KABOO_TURN_GAP_MS + s.rules.timer * 1000 : null;
}

const clone = (s: KabooState): KabooState => ({
  ...s,
  totals: s.totals.slice(),
  slots: s.slots.map((h) => h.slice()),
  deck: s.deck.slice(),
  discard: s.discard.slice(),
  peeked: s.peeked.map((p) => p.slice()),
  known: s.known.map((k) => k.slice()),
  seq: s.seq + 1,
});

const fail = (error: string): MoveCheck<KabooMove> => ({ ok: false, error });
const isIndex = (v: unknown, n: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n;

/** Validates a reference to a card on the table. */
function cardAt(s: KabooState, ref: unknown): KabooSlotRef | null {
  if (typeof ref !== 'object' || ref === null) return null;
  const { owner, slot } = ref as Record<string, unknown>;
  if (!isIndex(owner, s.players.length) || !isIndex(slot, s.slots[owner].length) || !s.slots[owner][slot]) return null;
  return { owner, slot };
}

const canDraw = (s: Pick<KabooState, 'deck' | 'discard'>) => s.deck.length > 0 || s.discard.length > 1;

export const kaboo: TurnBasedGame<KabooState, KabooMove> = {
  id: 'kaboo',
  minPlayers: 2,
  maxPlayers: 4,
  options: KABOO_OPTIONS,

  setup(players, options?: GameOptions) {
    const list = players.slice(0, 4);
    const length: KabooLength = options?.length === '50' || options?.length === '100' ? options.length : 'single';
    const timer = options?.timer === '15' || options?.timer === '20' ? Number(options.timer) : 0;
    const king = options?.king === 'look';
    const s = {
      players: list,
      rules: { length, timer, king },
      hand: 0,
      totals: list.map(() => 0),
      seq: 0,
      winners: null,
    } as unknown as KabooState;
    deal(s, Date.now());
    return s;
  },

  currentPlayer: (s) => (s.phase === 'play' ? s.players[s.turn] : null),

  checkMove(s, move, player) {
    if (s.phase === 'over') return fail(msg('La partita è finita'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non partecipi a questa partita'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as Record<string, unknown>;
    const mine = s.slots[me];

    switch (m.type) {
      case 'next':
        if (s.phase !== 'scored') return fail(msg('La mano non è finita'));
        return { ok: true, move: { type: 'next' } };

      case 'look':
        if (s.phase !== 'peek') return fail(msg('Il tempo per guardare le carte è finito'));
        if (s.peeked[me].length >= KABOO_PEEKS) return fail(msg('Hai già guardato 2 carte'));
        if (!isIndex(m.slot, mine.length) || s.peeked[me].includes(m.slot)) return fail(msg('Carta non valida'));
        return { ok: true, move: { type: 'look', slot: m.slot } };

      case 'snap':
        if (s.phase !== 'play') return fail(msg('Aspetta che inizi il gioco'));
        if (s.caller === me) return fail(msg('Hai chiamato «Change!»: le tue carte sono bloccate'));
        if (!s.snapOpen) return fail(msg('Troppo tardi per lo scarto rapido'));
        if (!isIndex(m.slot, mine.length) || !mine[m.slot]) return fail(msg('Carta non valida'));
        return { ok: true, move: { type: 'snap', slot: m.slot } };
    }

    if (s.phase !== 'play') return fail(msg('Aspetta che inizi il gioco'));
    if (s.turn !== me) return fail(msg('Non è il tuo turno'));
    const idle = s.drawn === null && s.power === null;

    switch (m.type) {
      case 'draw':
        if (!idle) return fail(msg('Hai già pescato'));
        if (!canDraw(s)) return fail(msg('Il mazzo è finito'));
        return { ok: true, move: { type: 'draw' } };

      case 'take':
        if (!idle) return fail(msg('Hai già pescato'));
        if (!top(s)) return fail(msg('Non ci sono carte scartate'));
        // It can't be discarded again: without cards it couldn't go anywhere.
        if (!mine.some(Boolean)) return fail(msg('Non hai carte da scambiare'));
        return { ok: true, move: { type: 'take' } };

      case 'kaboo':
        if (!idle) return fail(msg('Puoi chiamare «Change!» solo al posto di pescare'));
        if (s.caller !== null) return fail(msg('«Change!» è già stato chiamato'));
        return { ok: true, move: { type: 'kaboo' } };

      case 'swap':
        if (!s.drawn) return fail(msg('Prima pesca una carta'));
        if (!isIndex(m.slot, mine.length) || !mine[m.slot]) return fail(msg('Carta non valida'));
        return { ok: true, move: { type: 'swap', slot: m.slot } };

      case 'discard':
        if (!s.drawn) return fail(msg('Prima pesca una carta'));
        if (s.drawnFrom !== 'deck') return fail(msg('La carta presa dagli scarti va tenuta'));
        return { ok: true, move: { type: 'discard' } };

      case 'skip':
        if (!s.power) return fail(msg('Non hai poteri da usare'));
        return { ok: true, move: { type: 'skip' } };

      case 'peek': {
        if (s.power !== 'own' && s.power !== 'other' && s.power !== 'look')
          return fail(msg('Non puoi guardare carte adesso'));
        const ref = cardAt(s, m);
        if (!ref) return fail(msg('Carta non valida'));
        if (s.power === 'own' && ref.owner !== me) return fail(msg('Scegli una delle tue carte'));
        if (s.power === 'other' && ref.owner === me) return fail(msg('Scegli una carta di un avversario'));
        return { ok: true, move: { type: 'peek', ...ref } };
      }

      case 'exchange': {
        if (s.power !== 'swap') return fail(msg('Non puoi scambiare carte adesso'));
        const a = cardAt(s, m.a);
        const b = cardAt(s, m.b);
        if (!a || !b || (a.owner === b.owner && a.slot === b.slot)) return fail(msg('Scegli due carte diverse'));
        if (a.owner === s.caller || b.owner === s.caller)
          return fail(msg('Le carte di chi ha chiamato «Change!» sono bloccate'));
        return { ok: true, move: { type: 'exchange', a, b } };
      }
    }
    return fail(msg('Mossa non valida'));
  },

  applyMove(prev, move, player) {
    const s = clone(prev);
    const me = s.players.indexOf(player);
    const now = Date.now();

    switch (move.type) {
      case 'next':
        s.hand++;
        deal(s, now);
        return s;

      case 'look':
        s.peeked[me].push(move.slot);
        learn(s, me, s.slots[me][move.slot]!);
        return s;

      case 'snap': {
        const card = s.slots[me][move.slot]!;
        const t = top(s);
        reveal(s, card);
        if (t && card.rank === t.rank) {
          // The fastest wins: the window closes.
          s.slots[me][move.slot] = null;
          s.discard.push(card);
          s.snapOpen = false;
          s.last = { kind: 'snap', player: me, slot: move.slot, card, ok: true, penalty: false };
          return s;
        }
        // Wrong card: it goes back face down and a penalty card is added.
        const extra = drawCard(s);
        if (extra) {
          forget(s, extra);
          s.slots[me].push(extra);
        }
        s.last = { kind: 'snap', player: me, slot: move.slot, card, ok: false, penalty: !!extra };
        return s;
      }

      case 'draw': {
        const card = drawCard(s)!;
        forget(s, card);
        s.drawn = card;
        s.drawnFrom = 'deck';
        s.snapOpen = false;
        s.last = { kind: 'draw', player: me };
        s.deadline = moveDeadline(s, now);
        return s;
      }

      case 'take': {
        const card = s.discard.pop()!;
        s.drawn = card;
        s.drawnFrom = 'discard';
        s.snapOpen = false;
        s.last = { kind: 'take', player: me, card };
        s.deadline = moveDeadline(s, now);
        return s;
      }

      case 'kaboo':
        s.caller = me;
        s.snapOpen = false;
        s.last = { kind: 'kaboo', player: me };
        endTurn(s, now);
        return s;

      case 'swap': {
        const card = s.drawn!;
        const out = s.slots[me][move.slot]!;
        s.slots[me][move.slot] = card;
        learn(s, me, card);
        s.discard.push(out);
        reveal(s, out);
        s.snapOpen = true;
        s.last = { kind: 'swap', player: me, slot: move.slot, card: out };
        endTurn(s, now);
        return s;
      }

      case 'discard': {
        const card = s.drawn!;
        s.discard.push(card);
        reveal(s, card);
        s.drawn = null;
        s.drawnFrom = null;
        s.snapOpen = true;
        const power = kabooPower(card, s.rules.king);
        s.last = { kind: 'discard', player: me, card, power };
        if (power) {
          s.power = power;
          s.deadline = moveDeadline(s, now);
        } else endTurn(s, now);
        return s;
      }

      case 'peek': {
        const card = s.slots[move.owner][move.slot]!;
        learn(s, me, card);
        s.last = { kind: 'peek', player: me, owner: move.owner, slot: move.slot, card };
        if (s.power === 'look') {
          // Black King: after looking, an exchange of two cards (or a skip).
          s.power = 'swap';
          s.deadline = moveDeadline(s, now);
        } else endTurn(s, now);
        return s;
      }

      case 'exchange': {
        const { a, b } = move;
        const ca = s.slots[a.owner][a.slot];
        s.slots[a.owner][a.slot] = s.slots[b.owner][b.slot];
        s.slots[b.owner][b.slot] = ca;
        s.last = { kind: 'exchange', player: me, a, b };
        endTurn(s, now);
        return s;
      }

      case 'skip':
        s.last = { kind: 'skip', player: me };
        endTurn(s, now);
        return s;
    }
  },

  result: (s) => (s.phase === 'over' ? { winners: s.winners!.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s, viewer) => kabooView(s, viewer),

  deadline: (s) => (s.phase === 'over' ? null : s.deadline),

  expire(prev, now) {
    if (prev.phase === 'over' || prev.deadline === null || prev.deadline > now) return prev;
    const s = clone(prev);
    if (s.phase === 'peek') {
      s.phase = 'play';
      s.deadline = moveDeadline(s, now);
      return s;
    }
    if (s.phase === 'scored') {
      s.hand++;
      deal(s, now);
      return s;
    }
    // Out of time: the card in hand is discarded (without its power) and the turn passes.
    if (s.drawn) {
      s.discard.push(s.drawn);
      if (s.drawnFrom === 'deck') s.snapOpen = true;
    }
    s.last = { kind: 'timeout', player: s.turn };
    endTurn(s, now);
    return s;
  },
};

/** A card face up, face down (`back`) or a slot left empty (null). */
export type KabooSlotView = KabooCard | 'back' | null;

export interface KabooView {
  players: PlayerId[];
  /** Index of the viewer; -1 = spectator. */
  me: number;
  rules: KabooRules;
  hand: number;
  totals: number[];
  scores: number[] | null;
  phase: KabooPhase;
  slots: KabooSlotView[][];
  /** Slots the viewer looked at in the initial peek. */
  peeked: number[];
  deckCount: number;
  top: KabooCard | null;
  turn: number;
  turns: number;
  /** Card in hand: visible to its player, and to everyone if taken from the discards. */
  drawn: KabooCard | null;
  /** The current player has a card in hand. */
  holding: boolean;
  drawnFrom: 'deck' | 'discard' | null;
  power: KabooPower | null;
  caller: number | null;
  snapOpen: boolean;
  /** Time left before the deadline (ms). */
  timeLeft: number | null;
  last: KabooEvent | null;
  seq: number;
  winners: number[] | null;
}

/** View of `viewer` (null = spectator): used by the server and by local games. */
export function kabooView(s: KabooState, viewer: PlayerId | null, now = Date.now()): KabooView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const open = s.phase === 'scored' || s.phase === 'over';
  const peeked = me >= 0 && s.phase === 'peek' ? s.peeked[me] : [];
  const last = s.last?.kind === 'peek' && s.last.player !== me ? { ...s.last, card: null } : s.last;
  return {
    players: s.players,
    me,
    rules: s.rules,
    hand: s.hand,
    totals: s.totals,
    scores: s.scores,
    phase: s.phase,
    slots: s.slots.map((cards, owner) =>
      cards.map((c, slot) => (c === null ? null : open || (owner === me && peeked.includes(slot)) ? c : 'back')),
    ),
    peeked,
    deckCount: s.deck.length,
    top: top(s),
    turn: s.turn,
    turns: s.turns,
    drawn: s.drawn && (s.drawnFrom === 'discard' || me === s.turn) ? s.drawn : null,
    holding: s.drawn !== null,
    drawnFrom: s.drawnFrom,
    power: s.power,
    caller: s.caller,
    snapOpen: s.snapOpen,
    timeLeft: s.deadline === null || s.phase === 'over' ? null : Math.max(0, s.deadline - now),
    last,
    seq: s.seq,
    winners: s.winners,
  };
}

/** Average value of a card: what the CPU expects from one it doesn't know. */
export const KABOO_AVERAGE = kabooDeck().reduce((sum, c) => sum + kabooValue(c), 0) / KABOO_DECK_SIZE;

export type KabooLevel = 'facile' | 'medio' | 'difficile';

/** How well the CPU remembers what it has seen, and when it calls Kaboo. */
const LEVELS: Record<KabooLevel, { memory: number; call: number; margin: number }> = {
  facile: { memory: 0.6, call: 7, margin: 0 },
  medio: { memory: 0.85, call: 5, margin: 1 },
  difficile: { memory: 1, call: 4, margin: 2 },
};

interface Guess {
  slot: number;
  /** Value if the CPU remembers the card, null otherwise. */
  value: number | null;
  card: KabooCard;
}

/** What the CPU remembers of `owner`'s cards (forgetting some, by level). */
function recall(s: KabooState, me: number, owner: number, level: KabooLevel): Guess[] {
  const memory = LEVELS[level].memory;
  return s.slots[owner].flatMap((card, slot) => {
    if (!card) return [];
    const remembered = s.known[me].includes(card.id) && Math.random() < memory;
    return [{ slot, value: remembered ? kabooValue(card) : null, card }];
  });
}

const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** Initial peek of the CPU: the first cards it hasn't looked at yet. */
export function kabooCpuLook(s: KabooState, player: PlayerId): KabooMove | null {
  const me = s.players.indexOf(player);
  if (s.phase !== 'peek' || me < 0 || s.peeked[me].length >= KABOO_PEEKS) return null;
  const slot = s.slots[me].findIndex((c, i) => c && !s.peeked[me].includes(i));
  return slot < 0 ? null : { type: 'look', slot };
}

/** Quick discard of the CPU, if it remembers a card like the one on top. */
export function kabooCpuSnap(s: KabooState, player: PlayerId, level: KabooLevel = 'medio'): KabooMove | null {
  const me = s.players.indexOf(player);
  const t = top(s);
  if (s.phase !== 'play' || !s.snapOpen || !t || me < 0 || s.caller === me) return null;
  const match = recall(s, me, me, level).find((g) => g.value !== null && g.card.rank === t.rank);
  return match ? { type: 'snap', slot: match.slot } : null;
}

/**
 * Move of the CPU whose turn it is. It plays from its own knowledge
 * (`known`), never looking at cards it hasn't seen.
 */
export function kabooCpuMove(s: KabooState, player: PlayerId, level: KabooLevel = 'medio'): KabooMove {
  const me = s.players.indexOf(player);
  const { call, margin } = LEVELS[level];
  const own = recall(s, me, me, level);
  const unknown = own.filter((g) => g.value === null);
  const worst = own.filter((g) => g.value !== null).sort((a, b) => b.value! - a.value!)[0] ?? null;
  const opponents = s.players.map((_, i) => i).filter((i) => i !== me);

  if (s.power === 'own') {
    return unknown.length ? { type: 'peek', owner: me, slot: pick(unknown).slot } : { type: 'skip' };
  }
  if (s.power === 'other') {
    const targets = opponents.flatMap((o) =>
      recall(s, me, o, level)
        .filter((g) => g.value === null)
        .map((g) => ({ owner: o, slot: g.slot })),
    );
    return targets.length ? { type: 'peek', ...pick(targets) } : { type: 'skip' };
  }
  if (s.power === 'look') {
    // Black King: an unknown card of an opponent (to swap it if low), else one of ours.
    const theirs = opponents
      .filter((o) => o !== s.caller)
      .flatMap((o) =>
        recall(s, me, o, level)
          .filter((g) => g.value === null)
          .map((g) => ({ owner: o, slot: g.slot })),
      );
    if (theirs.length) return { type: 'peek', ...pick(theirs) };
    if (unknown.length) return { type: 'peek', owner: me, slot: pick(unknown).slot };
    if (own.length) return { type: 'peek', owner: me, slot: pick(own).slot };
    return { type: 'skip' };
  }
  if (s.power === 'swap') {
    const free = opponents.filter((o) => o !== s.caller);
    const theirs = free.flatMap((o) => recall(s, me, o, level).map((g) => ({ ...g, owner: o })));
    const low = theirs.filter((g) => g.value !== null).sort((a, b) => a.value! - b.value!)[0];
    // A card of ours known to be high goes to an opponent, for a low one or a random one.
    if (worst && low && worst.value! > low.value! + 2) {
      return { type: 'exchange', a: { owner: me, slot: worst.slot }, b: { owner: low.owner, slot: low.slot } };
    }
    const blind = theirs.filter((g) => g.value === null);
    if (worst && worst.value! >= 8 && blind.length) {
      const b = pick(blind);
      return { type: 'exchange', a: { owner: me, slot: worst.slot }, b: { owner: b.owner, slot: b.slot } };
    }
    return { type: 'skip' };
  }

  if (s.drawn) {
    const v = kabooValue(s.drawn);
    if (worst && worst.value! > v + margin) return { type: 'swap', slot: worst.slot };
    if (unknown.length && v <= 4) return { type: 'swap', slot: pick(unknown).slot };
    if (s.drawnFrom === 'deck') return { type: 'discard' };
    return { type: 'swap', slot: (worst ?? pick(own)).slot };
  }

  // Start of the turn: call Kaboo with a low enough total, or after a long hand.
  const estimate = own.reduce((sum, g) => sum + (g.value ?? KABOO_AVERAGE), 0);
  const n = s.players.length;
  if (s.caller === null && s.turns >= n && ((unknown.length <= 1 && estimate <= call) || s.turns >= n * 12)) {
    return { type: 'kaboo' };
  }
  if (own.length === 0) return s.caller === null ? { type: 'kaboo' } : { type: 'draw' };
  const t = top(s);
  if (t) {
    const v = kabooValue(t);
    if (v <= 1 || (worst && worst.value! - v >= 4) || (unknown.length && v <= 3)) return { type: 'take' };
  }
  if (canDraw(s)) return { type: 'draw' };
  return s.caller === null ? { type: 'kaboo' } : { type: 'take' };
}
