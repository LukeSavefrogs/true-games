import type { GameOption, GameOptions, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { randomInt, randomItem, shuffle } from '../random';

/**
 * Habanero: a card game of drawing and elimination in a spicy kitchen. On
 * your turn you play as many action cards as you like, then draw from the
 * top of the deck: whoever draws a Habanero without a Glass of Milk is out.
 * The last one left in the game wins. Any action can be cancelled by a
 * "Sputa" card, played by anyone in the few seconds after it.
 */

export type HabaneroKind =
  | 'habanero'
  | 'latte'
  | 'digiuno'
  | 'assaggia'
  | 'sbirciata'
  | 'impiattamento'
  | 'raschia'
  | 'rimescola'
  | 'ruba'
  | 'sputa';

export interface HabaneroCard {
  id: number;
  kind: HabaneroKind;
}

/** Cards that can be played on your turn (Sputa only answers another card). */
export const HABANERO_ACTIONS = [
  'digiuno',
  'assaggia',
  'sbirciata',
  'impiattamento',
  'raschia',
  'rimescola',
  'ruba',
] as const;
export type HabaneroAction = (typeof HABANERO_ACTIONS)[number];
export const isHabaneroAction = (kind: HabaneroKind): kind is HabaneroAction =>
  (HABANERO_ACTIONS as readonly string[]).includes(kind);

/** How many of each common card are in the deck. */
export const HABANERO_COUNTS: Record<HabaneroAction | 'sputa', number> = {
  digiuno: 4,
  assaggia: 4,
  sbirciata: 5,
  impiattamento: 3,
  raschia: 4,
  rimescola: 4,
  ruba: 4,
  sputa: 5,
};
/** Common cards dealt to each player, besides a Glass of Milk. */
export const HABANERO_HAND = 4;
/** Glasses of Milk shuffled into the deck, besides the one in each hand. */
export const HABANERO_SPARE_MILK = 1;
/** Cards seen by Sbirciata and Impiattamento. */
export const HABANERO_PEEK = 3;
/**
 * Time to answer a card with a Sputa: then it takes effect, or at once if
 * every other player lets it pass. Every Sputa starts it again.
 */
export const HABANERO_SPUTA_MS = 3000;
/**
 * After a Sputa no answer is taken for this long, so two players tapping at
 * the same moment can't both spit: the first one wins.
 */
export const HABANERO_SPUTA_LOCK_MS = 500;

export interface HabaneroRules {
  /** Seconds per move, 0 = no limit. */
  timer: number;
}

const TIMER_OPTION: GameOption = {
  id: 'timer',
  label: msg('Tempo'),
  default: 'none',
  choices: [
    { value: 'none', label: msg('Senza limiti') },
    { value: '20', label: msg('A tempo: 20 secondi per mossa') },
    { value: '40', label: msg('A tempo: 40 secondi per mossa') },
  ],
};

export const HABANERO_OPTIONS: readonly GameOption[] = [TIMER_OPTION];

/**
 * play: waiting for the current player's cards or draw; pending: a card was
 * played and can still be answered with a Sputa; arrange: the current player
 * reorders the top cards (Impiattamento); insert: they put back the Habanero
 * they survived.
 */
export type HabaneroPhase = 'play' | 'pending' | 'arrange' | 'insert' | 'over';

export interface HabaneroPending {
  player: number;
  card: HabaneroCard;
  /** Victim of Ruba ingrediente. */
  target: number | null;
  /** Who answered with a Sputa, in order: an odd number cancels the card. */
  sputa: number[];
  /** Who let the last card (or Sputa) pass: once every other player did, it takes effect. */
  passed: number[];
  /** No answer is taken before this time (just after a Sputa). */
  lockedUntil?: number;
}

export type HabaneroEvent =
  | { kind: 'play'; player: number; card: HabaneroCard; target: number | null }
  | { kind: 'sputa'; player: number; cancels: boolean }
  /** The card took effect (or was cancelled by the Sputas). */
  | { kind: 'resolve'; player: number; card: HabaneroCard; cancelled: boolean }
  /** `cards` only in the view of whoever looked. */
  | { kind: 'peek'; player: number; cards: HabaneroCard[] | null; arrange: boolean }
  | { kind: 'arranged'; player: number }
  /** `card` only in the view of the thief and the victim. */
  | { kind: 'steal'; player: number; target: number; card: HabaneroCard | null }
  | { kind: 'stealFail'; player: number; target: number }
  | { kind: 'shuffle'; player: number }
  /** `card` only in the view of who drew it (a Habanero is shown to all). */
  | { kind: 'draw'; player: number; bottom: boolean; card: HabaneroCard | null }
  | { kind: 'milk'; player: number }
  /** `pos` (0 = top) only in the view of who put it back. */
  | { kind: 'insert'; player: number; pos: number | null }
  | { kind: 'out'; player: number }
  /** The next player must play `turns` turns. */
  | { kind: 'attack'; player: number; target: number; turns: number }
  | { kind: 'skip'; player: number }
  | { kind: 'timeout'; player: number };

export interface HabaneroState {
  players: PlayerId[];
  rules: HabaneroRules;
  hands: HabaneroCard[][];
  /** Draw pile: index 0 is the top. */
  deck: HabaneroCard[];
  /** Discard pile: the last one is on top. */
  discard: HabaneroCard[];
  alive: boolean[];
  /** Eliminated players, in order. */
  out: number[];
  turn: number;
  /** Turns the current player still has to play (more than 1 after an Assaggia tu). */
  turnsLeft: number;
  /** The current turns come from an Assaggia tu (another one adds them up). */
  attacked: boolean;
  phase: HabaneroPhase;
  pending: HabaneroPending | null;
  /** The Habanero survived with a Glass of Milk, waiting to go back in the deck. */
  held: HabaneroCard | null;
  /** Ids of the cards in the deck whose place each player knows (peeked, put back). */
  known: number[][];
  /** When the Sputa window or the move ends. */
  deadline: number | null;
  /** What the last move or time limit did, in order. */
  events: HabaneroEvent[];
  /** Grows on every change: useful to animate the UI. */
  seq: number;
  winner: number | null;
}

export type HabaneroMove =
  | { type: 'play'; card: number; target?: number }
  | { type: 'sputa'; card: number }
  /** Let the card on the table (or the last Sputa) pass. */
  | { type: 'pass' }
  | { type: 'draw' }
  /** New order of the top cards: `order[i]` is the old index of the card going to place i. */
  | { type: 'arrange'; order: number[] }
  /** Where the Habanero goes back: 0 = top, deck length = bottom. */
  | { type: 'insert'; pos: number };

/** Common cards of a new game, with ids from 0. */
function commonCards(): HabaneroCard[] {
  const cards: HabaneroCard[] = [];
  for (const [kind, count] of Object.entries(HABANERO_COUNTS)) {
    for (let i = 0; i < count; i++) cards.push({ id: cards.length, kind: kind as HabaneroKind });
  }
  return cards;
}

const clone = (s: HabaneroState): HabaneroState => ({
  ...s,
  hands: s.hands.map((h) => h.slice()),
  deck: s.deck.slice(),
  discard: s.discard.slice(),
  alive: s.alive.slice(),
  out: s.out.slice(),
  known: s.known.map((k) => k.slice()),
  pending: s.pending && { ...s.pending, sputa: s.pending.sputa.slice(), passed: s.pending.passed.slice() },
  events: [],
  seq: s.seq + 1,
});

const moveDeadline = (s: HabaneroState, now: number) => (s.rules.timer ? now + s.rules.timer * 1000 : null);

/** Next player still in the game after `from`. */
export function habaneroNext(s: Pick<HabaneroState, 'alive'>, from: number): number {
  const n = s.alive.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (s.alive[i]) return i;
  }
  return from;
}

/** Habaneros still in the deck: one fewer than the players left (public). */
export const habaneroDanger = (s: Pick<HabaneroState, 'deck'>) => s.deck.filter((c) => c.kind === 'habanero').length;

/** Gives the turn to `player` for `turns` turns (mutates `s`). */
function startTurn(s: HabaneroState, player: number, turns: number, attacked: boolean, now: number) {
  s.turn = player;
  s.turnsLeft = turns;
  s.attacked = attacked;
  s.phase = 'play';
  s.pending = null;
  s.deadline = moveDeadline(s, now);
}

/** One of the current player's turns is over (mutates `s`). */
function endTurn(s: HabaneroState, now: number) {
  if (s.turnsLeft > 1) {
    startTurn(s, s.turn, s.turnsLeft - 1, s.attacked, now);
    return;
  }
  startTurn(s, habaneroNext(s, s.turn), 1, false, now);
}

/** A card left the deck from the top or the bottom: nothing else moves. */
function takeFromDeck(s: HabaneroState, bottom: boolean): HabaneroCard {
  const card = bottom ? s.deck.pop()! : s.deck.shift()!;
  s.known = s.known.map((k) => k.filter((id) => id !== card.id));
  return card;
}

/** The current player draws, from the top or the bottom (mutates `s`). */
function draw(s: HabaneroState, bottom: boolean, now: number) {
  const me = s.turn;
  const card = takeFromDeck(s, bottom);
  s.events.push({ kind: 'draw', player: me, bottom, card });
  if (card.kind !== 'habanero') {
    s.hands[me].push(card);
    endTurn(s, now);
    return;
  }
  const milk = s.hands[me].findIndex((c) => c.kind === 'latte');
  if (milk >= 0) {
    s.discard.push(...s.hands[me].splice(milk, 1));
    s.held = card;
    s.phase = 'insert';
    s.deadline = moveDeadline(s, now);
    s.events.push({ kind: 'milk', player: me });
    return;
  }
  // Out of the game: the Habanero and the hand go to the discards.
  s.alive[me] = false;
  s.out.push(me);
  s.discard.push(...s.hands[me], card);
  s.hands[me] = [];
  s.events.push({ kind: 'out', player: me });
  const left = s.alive.flatMap((a, i) => (a ? [i] : []));
  if (left.length === 1) {
    s.phase = 'over';
    s.winner = left[0];
    s.deadline = null;
    s.pending = null;
    return;
  }
  // Turns still owed after an Assaggia tu are lost.
  startTurn(s, habaneroNext(s, me), 1, false, now);
}

/** Puts the survived Habanero back in the deck, at `pos` from the top (mutates `s`). */
function insert(s: HabaneroState, pos: number, now: number) {
  const me = s.turn;
  const card = s.held!;
  s.deck.splice(pos, 0, card);
  s.held = null;
  // The others no longer know where the cards they had seen are.
  s.known = s.known.map((k, i) => (i === me ? [...k, card.id] : []));
  s.events.push({ kind: 'insert', player: me, pos });
  endTurn(s, now);
}

/** The card played takes effect, unless cancelled (mutates `s`). */
function resolve(s: HabaneroState, now: number) {
  const p = s.pending!;
  const cancelled = p.sputa.length % 2 === 1;
  const me = p.player;
  s.pending = null;
  s.phase = 'play';
  s.deadline = moveDeadline(s, now);
  s.events.push({ kind: 'resolve', player: me, card: p.card, cancelled });
  if (cancelled) return;
  switch (p.card.kind) {
    case 'digiuno':
      s.events.push({ kind: 'skip', player: me });
      endTurn(s, now);
      return;
    case 'assaggia': {
      const next = habaneroNext(s, me);
      const turns = (s.attacked ? s.turnsLeft : 0) + 2;
      s.events.push({ kind: 'attack', player: me, target: next, turns });
      startTurn(s, next, turns, true, now);
      return;
    }
    case 'sbirciata':
    case 'impiattamento': {
      const cards = s.deck.slice(0, HABANERO_PEEK);
      const seen = new Set(cards.map((c) => c.id));
      // Impiattamento may move these cards: only who plays it knows where they are now.
      // Sbirciata moves nothing, so the others still know what they knew.
      s.known = s.known.map((k, i) =>
        i === me
          ? [...k.filter((id) => !seen.has(id)), ...seen]
          : p.card.kind === 'impiattamento'
            ? k.filter((id) => !seen.has(id))
            : k,
      );
      const arrange = p.card.kind === 'impiattamento' && cards.length > 1;
      s.events.push({ kind: 'peek', player: me, cards, arrange });
      if (arrange) s.phase = 'arrange';
      return;
    }
    case 'raschia':
      draw(s, true, now);
      return;
    case 'rimescola':
      s.deck = shuffle(s.deck);
      s.known = s.known.map(() => []);
      s.events.push({ kind: 'shuffle', player: me });
      return;
    case 'ruba': {
      const target = p.target!;
      const hand = s.hands[target];
      if (!s.alive[target] || hand.length === 0) {
        s.events.push({ kind: 'stealFail', player: me, target });
        return;
      }
      const [card] = hand.splice(randomInt(hand.length), 1);
      s.hands[me].push(card);
      s.events.push({ kind: 'steal', player: me, target, card });
      return;
    }
  }
}

const fail = (error: string): MoveCheck<HabaneroMove> => ({ ok: false, error });
const isIndex = (v: unknown, n: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n;

/** Who played the last card of the chain (the action or the last Sputa). */
const lastAuthor = (p: HabaneroPending) => (p.sputa.length ? p.sputa[p.sputa.length - 1] : p.player);

/** Who can still answer the card on the table with a Sputa. */
export const habaneroCanSputa = (s: Pick<HabaneroState, 'phase' | 'pending' | 'alive'>, player: number) =>
  habaneroWaitingFor(s).includes(player);

/** Just after a Sputa, no answer is taken for a moment. */
const answerLocked = (s: HabaneroState, now = Date.now()) => (s.pending?.lockedUntil ?? 0) > now;

/** Who still has to answer the card on the table (Sputa or pass). */
export function habaneroWaitingFor(s: Pick<HabaneroState, 'phase' | 'pending' | 'alive'>): number[] {
  const p = s.pending;
  if (s.phase !== 'pending' || !p) return [];
  return s.alive.flatMap((a, i) => (a && i !== lastAuthor(p) && !p.passed.includes(i) ? [i] : []));
}

/** Valid targets of Ruba ingrediente for `player`. */
export const habaneroTargets = (s: Pick<HabaneroState, 'alive'> & { counts: number[] }, player: number) =>
  s.alive.flatMap((a, i) => (a && i !== player && s.counts[i] > 0 ? [i] : []));

const counts = (s: HabaneroState) => s.hands.map((h) => h.length);

export const habanero: TurnBasedGame<HabaneroState, HabaneroMove> = {
  id: 'habanero',
  minPlayers: 2,
  maxPlayers: 4,
  options: HABANERO_OPTIONS,

  setup(players, options?: GameOptions) {
    const list = players.slice(0, 4);
    const n = list.length;
    const timer = options?.timer === '20' || options?.timer === '40' ? Number(options.timer) : 0;
    const common = shuffle(commonCards());
    let id = common.length;
    const hands = list.map(() => [...common.splice(0, HABANERO_HAND), { id: id++, kind: 'latte' as const }]);
    const extra: HabaneroCard[] = [];
    for (let i = 0; i < HABANERO_SPARE_MILK; i++) extra.push({ id: id++, kind: 'latte' });
    for (let i = 0; i < n - 1; i++) extra.push({ id: id++, kind: 'habanero' });
    const now = Date.now();
    const s: HabaneroState = {
      players: list,
      rules: { timer },
      hands,
      deck: shuffle([...common, ...extra]),
      discard: [],
      alive: list.map(() => true),
      out: [],
      turn: randomInt(n),
      turnsLeft: 1,
      attacked: false,
      phase: 'play',
      pending: null,
      held: null,
      known: list.map(() => []),
      deadline: null,
      events: [],
      seq: 0,
      winner: null,
    };
    s.deadline = moveDeadline(s, now);
    return s;
  },

  currentPlayer: (s) =>
    s.phase === 'play' || s.phase === 'arrange' || s.phase === 'insert' ? s.players[s.turn] : null,

  checkMove(s, move, player) {
    if (s.phase === 'over') return fail(msg('La partita è finita'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non partecipi a questa partita'));
    if (!s.alive[me]) return fail(msg('Sei fuori dalla partita'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as Record<string, unknown>;
    const hand = s.hands[me];

    if (m.type === 'sputa') {
      const card = hand.find((c) => c.id === m.card);
      if (!card || card.kind !== 'sputa') return fail(msg('Non hai questa carta'));
      if (s.phase !== 'pending' || !s.pending) return fail(msg('Non c’è niente da annullare'));
      if (!habaneroCanSputa(s, me)) return fail(msg('Non puoi annullare la tua stessa carta'));
      if (answerLocked(s)) return fail(msg('Qualcuno ha appena sputato: aspetta un attimo'));
      return { ok: true, move: { type: 'sputa', card: card.id } };
    }

    if (m.type === 'pass') {
      if (!habaneroWaitingFor(s).includes(me)) return fail(msg('Non c’è niente a cui rispondere'));
      if (answerLocked(s)) return fail(msg('Qualcuno ha appena sputato: aspetta un attimo'));
      return { ok: true, move: { type: 'pass' } };
    }

    if (s.turn !== me) return fail(msg('Non è il tuo turno'));
    switch (m.type) {
      case 'play': {
        if (s.phase !== 'play') return fail(msg('Aspetta che la carta giocata faccia effetto'));
        const card = hand.find((c) => c.id === m.card);
        if (!card) return fail(msg('Non hai questa carta'));
        if (!isHabaneroAction(card.kind)) return fail(msg('Questa carta non si gioca così'));
        if (card.kind === 'ruba') {
          if (
            !isIndex(m.target, s.players.length) ||
            !habaneroTargets({ alive: s.alive, counts: counts(s) }, me).includes(m.target)
          ) {
            return fail(msg('Scegli un avversario con delle carte'));
          }
          return { ok: true, move: { type: 'play', card: card.id, target: m.target } };
        }
        return { ok: true, move: { type: 'play', card: card.id } };
      }
      case 'draw':
        if (s.phase !== 'play') return fail(msg('Aspetta che la carta giocata faccia effetto'));
        return { ok: true, move: { type: 'draw' } };
      case 'arrange': {
        if (s.phase !== 'arrange') return fail(msg('Non puoi riordinare il mazzo adesso'));
        const k = Math.min(HABANERO_PEEK, s.deck.length);
        const order = m.order;
        if (
          !Array.isArray(order) ||
          order.length !== k ||
          !order.every((i) => isIndex(i, k)) ||
          new Set(order).size !== k
        ) {
          return fail(msg('Ordine non valido'));
        }
        return { ok: true, move: { type: 'arrange', order: order as number[] } };
      }
      case 'insert':
        if (s.phase !== 'insert') return fail(msg('Non hai un Habanero da rimettere nel mazzo'));
        if (!isIndex(m.pos, s.deck.length + 1)) return fail(msg('Posizione non valida'));
        return { ok: true, move: { type: 'insert', pos: m.pos } };
    }
    return fail(msg('Mossa non valida'));
  },

  applyMove(prev, move, player) {
    const s = clone(prev);
    const me = s.players.indexOf(player);
    const now = Date.now();
    switch (move.type) {
      case 'play': {
        const i = s.hands[me].findIndex((c) => c.id === move.card);
        const [card] = s.hands[me].splice(i, 1);
        s.discard.push(card);
        const target = move.target ?? null;
        s.pending = { player: me, card, target, sputa: [], passed: [] };
        s.phase = 'pending';
        s.deadline = now + HABANERO_SPUTA_MS;
        s.events.push({ kind: 'play', player: me, card, target });
        return s;
      }
      case 'sputa': {
        const i = s.hands[me].findIndex((c) => c.id === move.card);
        s.discard.push(...s.hands[me].splice(i, 1));
        s.pending!.sputa.push(me);
        // A new card to answer: everyone else answers again.
        s.pending!.passed = [];
        s.pending!.lockedUntil = now + HABANERO_SPUTA_LOCK_MS;
        s.deadline = now + HABANERO_SPUTA_MS;
        s.events.push({ kind: 'sputa', player: me, cancels: s.pending!.sputa.length % 2 === 1 });
        return s;
      }
      case 'pass':
        s.pending!.passed.push(me);
        if (habaneroWaitingFor(s).length === 0) resolve(s, now);
        return s;
      case 'draw':
        draw(s, false, now);
        return s;
      case 'arrange': {
        const top = s.deck.slice(0, move.order.length);
        s.deck.splice(0, top.length, ...move.order.map((i) => top[i]));
        s.phase = 'play';
        s.deadline = moveDeadline(s, now);
        s.events.push({ kind: 'arranged', player: me });
        return s;
      }
      case 'insert':
        insert(s, move.pos, now);
        return s;
    }
  },

  result: (s) => (s.phase === 'over' && s.winner !== null ? { winners: [s.players[s.winner]] } : null),

  participants: (s) => s.players,

  playerView: (s, viewer) => habaneroView(s, viewer),

  deadline: (s) => (s.phase === 'over' ? null : s.deadline),

  expire(prev, now) {
    if (prev.phase === 'over' || prev.deadline === null || prev.deadline > now) return prev;
    const s = clone(prev);
    switch (s.phase) {
      case 'pending':
        resolve(s, now);
        return s;
      case 'arrange':
        // The order stays as it is.
        s.phase = 'play';
        s.deadline = moveDeadline(s, now);
        s.events.push({ kind: 'arranged', player: s.turn });
        return s;
      case 'insert':
        s.events.push({ kind: 'timeout', player: s.turn });
        insert(s, randomInt(s.deck.length + 1), now);
        return s;
      default:
        // Out of time: the player draws.
        s.events.push({ kind: 'timeout', player: s.turn });
        draw(s, false, now);
        return s;
    }
  },
};

export interface HabaneroView {
  players: PlayerId[];
  /** Index of the viewer; -1 = spectator. */
  me: number;
  rules: HabaneroRules;
  /** The viewer's cards (empty for spectators). */
  hand: HabaneroCard[];
  /** How many cards each player has. */
  counts: number[];
  alive: boolean[];
  out: number[];
  deckCount: number;
  /** Habaneros still in the deck. */
  danger: number;
  /** Discard pile, the last one on top (only the last few). */
  discard: HabaneroCard[];
  discardCount: number;
  turn: number;
  turnsLeft: number;
  phase: HabaneroPhase;
  pending: HabaneroPending | null;
  /** Top cards to reorder, for the current player during Impiattamento. */
  arrange: HabaneroCard[] | null;
  /** What the viewer knows of the top cards of the deck (null = unknown). */
  top: (HabaneroCard | null)[];
  /** Where the viewer knows a Habanero is (0 = top), beyond `top` too. */
  traps: number[];
  /** Time left before the deadline (ms). */
  timeLeft: number | null;
  /** Time left before answers are taken again, just after a Sputa (ms). */
  lockLeft: number;
  events: HabaneroEvent[];
  seq: number;
  winner: number | null;
}

/** An event as `me` sees it: secrets of the others are hidden. */
function hideEvent(e: HabaneroEvent, me: number): HabaneroEvent {
  switch (e.kind) {
    case 'peek':
      return e.player === me ? e : { ...e, cards: null };
    case 'steal':
      return e.player === me || e.target === me ? e : { ...e, card: null };
    case 'draw':
      return e.player === me || e.card?.kind === 'habanero' ? e : { ...e, card: null };
    case 'insert':
      return e.player === me ? e : { ...e, pos: null };
    default:
      return e;
  }
}

/** Shown cards of the discard pile. */
const DISCARD_SHOWN = 6;

/** View of `viewer` (null = spectator): used by the server and by local games. */
export function habaneroView(s: HabaneroState, viewer: PlayerId | null, now = Date.now()): HabaneroView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const known = me >= 0 ? s.known[me] : [];
  const top = s.deck.slice(0, HABANERO_PEEK).map((c) => (known.includes(c.id) ? c : null));
  const traps = s.deck.flatMap((c, i) => (c.kind === 'habanero' && known.includes(c.id) ? [i] : []));
  return {
    players: s.players,
    me,
    rules: s.rules,
    hand: me >= 0 ? s.hands[me] : [],
    counts: counts(s),
    alive: s.alive,
    out: s.out,
    deckCount: s.deck.length,
    danger: habaneroDanger(s),
    discard: s.discard.slice(-DISCARD_SHOWN),
    discardCount: s.discard.length,
    turn: s.turn,
    turnsLeft: s.turnsLeft,
    phase: s.phase,
    pending: s.pending,
    arrange: s.phase === 'arrange' && me === s.turn ? s.deck.slice(0, HABANERO_PEEK) : null,
    top,
    traps,
    timeLeft: s.deadline === null || s.phase === 'over' ? null : Math.max(0, s.deadline - now),
    lockLeft: Math.max(0, (s.pending?.lockedUntil ?? 0) - now),
    events: s.events.map((e) => hideEvent(e, me)),
    seq: s.seq,
    winner: s.winner,
  };
}

export type HabaneroLevel = 'facile' | 'medio' | 'difficile';

/**
 * How cautious the CPU is: `risk` = chance of a Habanero above which it
 * looks or escapes; `steal` = how often it plays Ruba; `sputa` = how often it
 * defends itself with a Sputa.
 */
const LEVELS: Record<HabaneroLevel, { risk: number; steal: number; sputa: number; aim: boolean }> = {
  facile: { risk: 0.45, steal: 0.25, sputa: 0.35, aim: false },
  medio: { risk: 0.25, steal: 0.45, sputa: 0.65, aim: false },
  difficile: { risk: 0.15, steal: 0.6, sputa: 0.85, aim: true },
};

const has = (hand: HabaneroCard[], kind: HabaneroKind) => hand.find((c) => c.kind === kind) ?? null;

/** Where `player` knows the cards of the deck are: card at each place, or null. */
function knownDeck(s: HabaneroState, me: number): (HabaneroCard | null)[] {
  return s.deck.map((c) => (s.known[me].includes(c.id) ? c : null));
}

/**
 * Move of the CPU whose turn it is. It plays from its own knowledge
 * (`known`), never looking at cards it hasn't seen.
 */
export function habaneroCpuMove(s: HabaneroState, player: PlayerId, level: HabaneroLevel = 'medio'): HabaneroMove {
  const me = s.players.indexOf(player);
  const cfg = LEVELS[level];
  const hand = s.hands[me];
  const deck = knownDeck(s, me);
  const dodge = has(hand, 'assaggia') ?? has(hand, 'digiuno');

  if (s.phase === 'insert') {
    const n = s.deck.length;
    // Right on top (the next player is in trouble) or not far, by level.
    if (cfg.aim && Math.random() < 0.6) return { type: 'insert', pos: 0 };
    const span = level === 'facile' ? n : Math.min(n, 4);
    return { type: 'insert', pos: randomInt(span + 1) };
  }

  if (s.phase === 'arrange') {
    const k = Math.min(HABANERO_PEEK, s.deck.length);
    const idx = Array.from({ length: k }, (_, i) => i);
    const hot = idx.filter((i) => s.deck[i].kind === 'habanero');
    const safe = idx.filter((i) => s.deck[i].kind !== 'habanero');
    // With a way out, the Habaneros go on top for the next player; otherwise down.
    return { type: 'arrange', order: dodge && hot.length ? [...hot, ...safe] : [...safe, ...hot] };
  }

  const play = (card: HabaneroCard, target?: number): HabaneroMove =>
    target === undefined ? { type: 'play', card: card.id } : { type: 'play', card: card.id, target };
  const milk = !!has(hand, 'latte');
  const top = deck[0] ?? null;

  // Steal from whoever has the most cards.
  const ruba = has(hand, 'ruba');
  const targets = habaneroTargets({ alive: s.alive, counts: counts(s) }, me);
  const stealMove = () => {
    const most = Math.max(...targets.map((i) => s.hands[i].length));
    const best = targets.filter((i) => s.hands[i].length === most);
    return play(ruba!, randomItem(best));
  };

  if (top?.kind === 'habanero') {
    // A Habanero waits on top: get away from it.
    const bottom = deck[deck.length - 1];
    const options = [
      has(hand, 'assaggia'),
      has(hand, 'digiuno'),
      bottom?.kind === 'habanero' ? null : has(hand, 'raschia'),
      has(hand, 'rimescola'),
      has(hand, 'impiattamento'),
    ].filter((c): c is HabaneroCard => !!c);
    if (options.length) return play(level === 'facile' ? randomItem(options) : options[0]);
    return { type: 'draw' };
  }

  if (ruba && targets.length && Math.random() < cfg.steal) return stealMove();

  if (!top) {
    const risk = habaneroDanger(s) / Math.max(1, s.deck.length);
    const worry = milk ? cfg.risk * 2 : cfg.risk;
    if (risk > worry) {
      const look = has(hand, 'sbirciata') ?? has(hand, 'impiattamento');
      if (look) return play(look);
      if (!milk && dodge && risk > worry * 1.5) return play(dodge);
    }
  }
  return { type: 'draw' };
}

/**
 * Sputa of the CPU on the card on the table, if it wants to: when the card
 * hurts it (an Assaggia tu passing it turns, a theft from its hand), or to
 * save its own card from a Sputa.
 */
export function habaneroCpuSputa(
  s: HabaneroState,
  player: PlayerId,
  level: HabaneroLevel = 'medio',
  /** Skip the chance of not seeing it (the CPU already decided to answer). */
  decided = false,
): HabaneroMove | null {
  const me = s.players.indexOf(player);
  const p = s.pending;
  if (!p || me < 0 || !habaneroCanSputa(s, me)) return null;
  const card = has(s.hands[me], 'sputa');
  if (!card) return null;
  const cfg = LEVELS[level];
  const happens = p.sputa.length % 2 === 0;
  const kind = p.card.kind;
  let want = false;
  if (p.player === me) {
    // Our card was cancelled: answer back if it mattered.
    const top = knownDeck(s, me)[0];
    want = !happens && (kind === 'ruba' || ((kind === 'assaggia' || kind === 'digiuno') && top?.kind === 'habanero'));
  } else if (happens) {
    if (kind === 'assaggia') want = habaneroNext(s, p.player) === me;
    else if (kind === 'ruba') want = p.target === me;
    else if (cfg.aim && (kind === 'digiuno' || kind === 'raschia')) {
      want = knownDeck(s, me)[0]?.kind === 'habanero';
    }
  }
  return want && (decided || Math.random() < cfg.sputa) ? { type: 'sputa', card: card.id } : null;
}
