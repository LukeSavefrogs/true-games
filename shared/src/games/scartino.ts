import { msg } from '../i18n';
import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';

/**
 * Scartino: discard a card of the same color or symbol as the one on top.
 * Whoever is left with one card must say "Scartino!", otherwise they can be
 * caught by the opponents and draw 2 cards. The first to run out of cards wins.
 */

export const SCARTINO_COLORS = 4;
export const SCARTINO_HAND = 7;
export const SCARTINO_PENALTY = 2;

export type ScartinoAction = 'salta' | 'inverti' | 'pesca2' | 'cambia' | 'cambia4';
/** Number from 0 to 9 or action. */
export type ScartinoFace = number | ScartinoAction;

export interface ScartinoCard {
  id: number;
  /** 0..3; null for the Cambia colore (wild) cards. */
  color: number | null;
  face: ScartinoFace;
}

/** Rule variants chosen before the game. */
export interface ScartinoRules {
  /** Drawing is allowed even with a playable card. */
  freeDraw: boolean;
  /** Pesca 2 on Pesca 2 and +4 on +4 stack. */
  stacking: boolean;
  /** A card identical to the last discarded one can be played out of turn. */
  twinCard: boolean;
  /** The last card can be a special one (otherwise only numbers). */
  specialFinish: boolean;
}

export const SCARTINO_OPTIONS: readonly GameOption[] = [
  {
    id: 'freeDraw',
    label: msg('Pesca libera'),
    description: msg('Puoi pescare anche se hai una carta da giocare.'),
    default: false,
  },
  {
    id: 'stacking',
    label: msg('Accumulo'),
    description: msg(
      'Rispondi a un Pesca 2 con un Pesca 2 e a un +4 con un +4: chi non risponde pesca il totale e salta il turno.',
    ),
    default: false,
  },
  {
    id: 'twinCard',
    label: msg('Carta gemella'),
    description: msg(
      'Chi ha una carta identica a quella appena scartata può giocarla subito, anche fuori turno: il gioco riprende da lui.',
    ),
    default: false,
  },
  {
    id: 'specialFinish',
    label: msg('Chiusura speciale'),
    description: msg('Puoi chiudere la partita anche con una carta speciale, non solo con un numero.'),
    default: false,
  },
];

export type ScartinoEvent =
  | { kind: 'play'; player: number; card: ScartinoCard; victim?: number; drew?: number; twin?: boolean }
  | { kind: 'draw'; player: number; count: number; reshuffled?: boolean; penalty?: boolean }
  | { kind: 'pass'; player: number }
  | { kind: 'call'; player: number }
  | { kind: 'catch'; player: number; target: number; count: number };

export interface ScartinoState {
  players: PlayerId[];
  rules: ScartinoRules;
  hands: ScartinoCard[][];
  deck: ScartinoCard[];
  /** Discard pile: the last one is on top. */
  discard: ScartinoCard[];
  /** Active color (chosen with the Cambia colore cards). */
  color: number;
  turn: number;
  direction: 1 | -1;
  /** Just-drawn card that can still be played (id); null = none. */
  drawn: number | null;
  /** Stack: cards to draw for whoever doesn't respond (0 = none). */
  pending: number;
  /** Who just discarded the top card, while it can still be answered with a twin. */
  twinFrom: number | null;
  /** Who has declared "Scartino!". */
  called: boolean[];
  /** Who is left with one card without declaring it and can be caught. */
  exposed: boolean[];
  last: ScartinoEvent | null;
  /** Grows on every move: useful to animate the UI. */
  seq: number;
  winner: number | null;
}

/** What a player (or a spectator) sees: no other hands and no deck. */
export interface ScartinoView {
  players: PlayerId[];
  rules: ScartinoRules;
  /** Index of the viewer; -1 = spectator. */
  me: number;
  /** Hand of the viewer (empty for the spectator). */
  hand: ScartinoCard[];
  counts: number[];
  deckCount: number;
  discardCount: number;
  top: ScartinoCard;
  color: number;
  turn: number;
  direction: 1 | -1;
  /** Just-drawn playable card: only for the current player. */
  drawn: number | null;
  pending: number;
  twinFrom: number | null;
  called: boolean[];
  exposed: boolean[];
  last: ScartinoEvent | null;
  seq: number;
  winner: number | null;
}

export type ScartinoMove =
  | { type: 'play'; card: number; color?: number; call?: boolean }
  /** Twin card, played even out of turn. */
  | { type: 'twin'; card: number; color?: number; call?: boolean }
  | { type: 'draw' }
  | { type: 'pass' }
  | { type: 'call' }
  | { type: 'catch'; target: number };

export const isWild = (c: ScartinoCard) => c.color === null;
const isDrawCard = (c: ScartinoCard) => c.face === 'pesca2' || c.face === 'cambia4';
const sameCard = (a: ScartinoCard, b: ScartinoCard) => a.color === b.color && a.face === b.face;

/** 108-card deck: per color one 0, two of each number and action; 4+4 Cambia colore. */
export function scartinoDeck(): ScartinoCard[] {
  const cards: Omit<ScartinoCard, 'id'>[] = [];
  for (let color = 0; color < SCARTINO_COLORS; color++) {
    cards.push({ color, face: 0 });
    for (let n = 1; n <= 9; n++) cards.push({ color, face: n }, { color, face: n });
    for (const a of ['salta', 'inverti', 'pesca2'] as const) cards.push({ color, face: a }, { color, face: a });
  }
  for (let i = 0; i < 4; i++) cards.push({ color: null, face: 'cambia' }, { color: null, face: 'cambia4' });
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

/** Can `card` be discarded on `top` with the active color `color`? */
export const scartinoCanPlay = (card: ScartinoCard, top: ScartinoCard, color: number) =>
  isWild(card) || card.color === color || card.face === top.face;

/** As above, but with a stack in progress you can only respond with the same card. */
const canPlayNow = (s: Pick<ScartinoState, 'pending' | 'color'>, card: ScartinoCard, top: ScartinoCard) =>
  s.pending > 0 ? card.face === top.face : scartinoCanPlay(card, top, s.color);

/** Without the specialFinish rule the last card must be a number. */
const canFinishWith = (s: Pick<ScartinoState, 'rules'>, hand: ScartinoCard[], card: ScartinoCard) =>
  s.rules.specialFinish || hand.length > 1 || typeof card.face === 'number';

const top = (s: ScartinoState) => s.discard[s.discard.length - 1];

const step = (s: ScartinoState, from: number, by = 1) => {
  const n = s.players.length;
  return (((from + s.direction * by) % n) + n) % n;
};

/** Draws `count` cards for `player`, reshuffling the discards if needed (mutates `s`). */
function drawCards(s: ScartinoState, player: number, count: number) {
  const got: ScartinoCard[] = [];
  let reshuffled = false;
  for (let i = 0; i < count; i++) {
    if (s.deck.length === 0 && s.discard.length > 1) {
      s.deck = shuffle(s.discard.slice(0, -1));
      s.discard = s.discard.slice(-1);
      reshuffled = true;
    }
    const card = s.deck.pop();
    if (!card) break;
    got.push(card);
  }
  s.hands[player] = [...s.hands[player], ...got];
  if (got.length) {
    s.called[player] = false;
    s.exposed[player] = false;
  }
  return { got, reshuffled };
}

/**
 * Passes the turn from `from` to `next`: whoever starts a new turn can no longer
 * be caught (if they play again right away, as with Salta with two, they stay exposed).
 */
function giveTurn(s: ScartinoState, from: number, next: number) {
  s.turn = next;
  s.drawn = null;
  if (next !== from) s.exposed[next] = false;
}

/** Discards `card` from `me`'s hand and applies its effect (mutates `s`). */
function discard(
  s: ScartinoState,
  me: number,
  cardId: number,
  color: number | undefined,
  call: boolean,
  twin: boolean,
) {
  const hand = s.hands[me];
  const card = hand.find((c) => c.id === cardId)!;
  s.hands[me] = hand.filter((c) => c !== card);
  s.discard.push(card);
  s.color = card.color ?? color!;
  s.twinFrom = s.rules.twinCard ? me : null;
  const left = s.hands[me].length;
  if (call) s.called[me] = true;
  if (left !== 1) s.called[me] = false;
  s.exposed[me] = left === 1 && !s.called[me];
  const event: ScartinoEvent = { kind: 'play', player: me, card, ...(twin && { twin }) };
  s.last = event;
  if (left === 0) {
    s.winner = me;
    s.drawn = null;
    s.twinFrom = null;
    return;
  }

  const n = s.players.length;
  let next = step(s, me);
  switch (card.face) {
    case 'inverti':
      s.direction = s.direction === 1 ? -1 : 1;
      // With two, Inverti lets whoever discarded it play again.
      next = n === 2 ? me : step(s, me);
      break;
    case 'salta':
      event.victim = next;
      next = step(s, me, 2);
      break;
    case 'pesca2':
    case 'cambia4': {
      const amount = card.face === 'pesca2' ? 2 : 4;
      // With stacking the next player can respond: they draw only if they don't.
      if (s.rules.stacking) {
        s.pending += amount;
        break;
      }
      const victim = next;
      const { got } = drawCards(s, victim, amount);
      event.victim = victim;
      event.drew = got.length;
      next = step(s, me, 2);
      break;
    }
  }
  giveTurn(s, me, next);
}

const clone = (s: ScartinoState): ScartinoState => ({
  ...s,
  hands: s.hands.map((h) => h.slice()),
  deck: s.deck.slice(),
  discard: s.discard.slice(),
  called: s.called.slice(),
  exposed: s.exposed.slice(),
  seq: s.seq + 1,
});

const fail = (error: string): MoveCheck<ScartinoMove> => ({ ok: false, error });

const isIndex = (v: unknown, n: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n;

/** Checks color and "Scartino!" of a card to discard (shared by play and twin). */
function discardExtras(
  card: ScartinoCard,
  m: Record<string, unknown>,
): { error: string; extras?: undefined } | { error?: undefined; extras: { color?: number; call?: boolean } } {
  let color: number | undefined;
  if (isWild(card)) {
    if (!isIndex(m.color, SCARTINO_COLORS)) return { error: msg('Scegli un colore') };
    color = m.color;
  }
  if (m.call !== undefined && typeof m.call !== 'boolean') return { error: msg('Mossa non valida') };
  return { extras: { ...(color !== undefined && { color }), ...(m.call === true && { call: true }) } };
}

export const scartino: TurnBasedGame<ScartinoState, ScartinoMove> = {
  id: 'scartino',
  minPlayers: 2,
  maxPlayers: 6,
  options: SCARTINO_OPTIONS,

  setup(players, options?: GameOptions) {
    const list = players.slice(0, 6);
    const deck = shuffle(scartinoDeck());
    const hands = list.map(() => deck.splice(0, SCARTINO_HAND));
    // The first face-up card is a number: the others go back to the bottom of the deck.
    let first = deck.pop()!;
    while (typeof first.face !== 'number') {
      deck.unshift(first);
      first = deck.pop()!;
    }
    return {
      players: list,
      rules: {
        freeDraw: options?.freeDraw === true,
        stacking: options?.stacking === true,
        twinCard: options?.twinCard === true,
        specialFinish: options?.specialFinish === true,
      },
      hands,
      deck,
      discard: [first],
      color: first.color!,
      turn: 0,
      direction: 1,
      drawn: null,
      pending: 0,
      twinFrom: null,
      called: list.map(() => false),
      exposed: list.map(() => false),
      last: null,
      seq: 0,
      winner: null,
    };
  },

  currentPlayer: (s) => (s.winner !== null ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('La partita è finita'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non partecipi a questa partita'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as Record<string, unknown>;
    const hand = s.hands[me];

    switch (m.type) {
      case 'call':
        if (s.called[me]) return fail(msg('Hai già detto Scartino!'));
        if (hand.length === 1 || (hand.length === 2 && s.turn === me)) return { ok: true, move: { type: 'call' } };
        return fail(msg('Puoi dire Scartino! solo quando ti resta una carta'));

      case 'catch': {
        if (!isIndex(m.target, s.players.length) || m.target === me) return fail(msg('Giocatore non valido'));
        if (!s.exposed[m.target]) return fail(msg('Non puoi coglierlo adesso'));
        return { ok: true, move: { type: 'catch', target: m.target } };
      }

      case 'twin': {
        if (!s.rules.twinCard) return fail(msg('La carta gemella non è attiva'));
        if (s.twinFrom === null) return fail(msg('Troppo tardi per la carta gemella'));
        if (s.twinFrom === me) return fail(msg('Hai appena scartato tu'));
        const card = hand.find((c) => c.id === m.card);
        if (!card) return fail(msg('Non hai questa carta'));
        if (!sameCard(card, top(s))) return fail(msg('La carta non è identica a quella scartata'));
        if (!canFinishWith(s, hand, card)) return fail(msg("L'ultima carta deve essere un numero"));
        const r = discardExtras(card, m);
        if (r.error) return fail(r.error);
        return { ok: true, move: { type: 'twin', card: card.id, ...r.extras } };
      }
    }

    if (s.turn !== me) return fail(msg('Non è il tuo turno'));
    switch (m.type) {
      case 'draw':
        if (s.drawn !== null) return fail(msg('Hai già pescato: gioca la carta o passa'));
        if (
          s.pending === 0 &&
          !s.rules.freeDraw &&
          hand.some((c) => scartinoCanPlay(c, top(s), s.color) && canFinishWith(s, hand, c))
        ) {
          return fail(msg('Hai una carta da giocare'));
        }
        return { ok: true, move: { type: 'draw' } };

      case 'pass':
        if (s.drawn === null) return fail(msg('Puoi passare solo dopo aver pescato'));
        return { ok: true, move: { type: 'pass' } };

      case 'play': {
        const card = hand.find((c) => c.id === m.card);
        if (!card) return fail(msg('Non hai questa carta'));
        if (s.drawn !== null && card.id !== s.drawn) return fail(msg('Puoi giocare solo la carta pescata'));
        if (!canPlayNow(s, card, top(s))) {
          return fail(
            s.pending > 0 ? msg('Rispondi con la stessa carta o pesca') : msg('Questa carta non si può scartare'),
          );
        }
        if (!canFinishWith(s, hand, card)) return fail(msg("L'ultima carta deve essere un numero"));
        const r = discardExtras(card, m);
        if (r.error) return fail(r.error);
        return { ok: true, move: { type: 'play', card: card.id, ...r.extras } };
      }
    }
    return fail(msg('Mossa non valida'));
  },

  applyMove(prev, move, player) {
    const s = clone(prev);
    const me = s.players.indexOf(player);

    switch (move.type) {
      case 'call':
        s.called[me] = true;
        s.exposed[me] = false;
        s.last = { kind: 'call', player: me };
        return s;

      case 'catch': {
        const { got } = drawCards(s, move.target, SCARTINO_PENALTY);
        s.last = { kind: 'catch', player: me, target: move.target, count: got.length };
        return s;
      }

      case 'draw': {
        s.twinFrom = null;
        // Stack: whoever doesn't respond draws the total and skips the turn.
        if (s.pending > 0) {
          const { got, reshuffled } = drawCards(s, me, s.pending);
          s.pending = 0;
          s.last = { kind: 'draw', player: me, count: got.length, penalty: true, ...(reshuffled && { reshuffled }) };
          giveTurn(s, me, step(s, me));
          return s;
        }
        const { got, reshuffled } = drawCards(s, me, 1);
        s.last = { kind: 'draw', player: me, count: got.length, ...(reshuffled && { reshuffled }) };
        const card = got[0];
        if (card && scartinoCanPlay(card, top(s), s.color)) s.drawn = card.id;
        else giveTurn(s, me, step(s, me));
        return s;
      }

      case 'pass':
        s.twinFrom = null;
        s.last = { kind: 'pass', player: me };
        giveTurn(s, me, step(s, me));
        return s;

      case 'play':
        discard(s, me, move.card, move.color, move.call === true, false);
        return s;

      case 'twin':
        // Play resumes from whoever played the twin.
        s.drawn = null;
        s.turn = me;
        discard(s, me, move.card, move.color, move.call === true, true);
        return s;
    }
  },

  result(s): GameResult | null {
    return s.winner === null ? null : { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,

  playerView: (s, viewer) => scartinoView(s, viewer),
};

/** View of `viewer` (null = spectator): used by the server and by local games. */
export function scartinoView(s: ScartinoState, viewer: PlayerId | null): ScartinoView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  return {
    players: s.players,
    rules: s.rules,
    me,
    hand: me >= 0 ? s.hands[me] : [],
    counts: s.hands.map((h) => h.length),
    deckCount: s.deck.length,
    discardCount: s.discard.length,
    top: top(s),
    color: s.color,
    turn: s.turn,
    direction: s.direction,
    drawn: me >= 0 && me === s.turn ? s.drawn : null,
    pending: s.pending,
    twinFrom: s.twinFrom,
    called: s.called,
    exposed: s.exposed,
    last: s.last,
    seq: s.seq,
    winner: s.winner,
  };
}

/** Viewer's cards that can be discarded now. */
export function scartinoPlayable(v: ScartinoView): number[] {
  if (v.winner !== null || v.me < 0 || v.turn !== v.me) return [];
  return v.hand
    .filter((c) => (v.drawn === null || c.id === v.drawn) && canPlayNow(v, c, v.top) && canFinishWith(v, v.hand, c))
    .map((c) => c.id);
}

/** Viewer's twin cards, playable even out of turn. */
export function scartinoTwins(v: ScartinoView): number[] {
  if (!v.rules.twinCard || v.winner !== null || v.me < 0 || v.twinFrom === null || v.twinFrom === v.me) return [];
  return v.hand.filter((c) => sameCard(c, v.top) && canFinishWith(v, v.hand, c)).map((c) => c.id);
}

/** Can the viewer draw now? */
export function scartinoCanDraw(v: ScartinoView): boolean {
  if (v.winner !== null || v.me < 0 || v.turn !== v.me || v.drawn !== null) return false;
  return v.pending > 0 || v.rules.freeDraw || scartinoPlayable(v).length === 0;
}

/** Most common color in hand (random if there are no colored cards). */
export function scartinoBestColor(hand: ScartinoCard[]): number {
  const count = Array<number>(SCARTINO_COLORS).fill(0);
  for (const c of hand) if (c.color !== null) count[c.color]++;
  const max = Math.max(...count);
  const best = count.flatMap((n, i) => (n === max ? [i] : []));
  return best[Math.floor(Math.random() * best.length)];
}

/** Discard of `card` with color and "Scartino!" chosen by the CPU. */
function cpuDiscard(v: ScartinoView, card: ScartinoCard, forget: number) {
  const rest = v.hand.filter((c) => c.id !== card.id);
  const call = rest.length === 1 && Math.random() >= forget;
  return {
    card: card.id,
    ...(isWild(card) && { color: scartinoBestColor(rest) }),
    ...(call && { call }),
  };
}

/**
 * Move of the CPU whose turn it is, based on its view. `forget` = probability
 * of forgetting to say Scartino!.
 */
export function scartinoCpuMove(v: ScartinoView, forget = 0.15): ScartinoMove {
  const playable = scartinoPlayable(v);
  if (playable.length === 0) return v.drawn !== null ? { type: 'pass' } : { type: 'draw' };
  // Without specialFinish, keep a drawn number to close after the last special card.
  if (!v.rules.specialFinish && v.drawn !== null && v.hand.length === 2) {
    const other = v.hand.find((c) => c.id !== v.drawn)!;
    const drawn = v.hand.find((c) => c.id === v.drawn)!;
    if (typeof drawn.face === 'number' && typeof other.face !== 'number') return { type: 'pass' };
  }

  const n = v.players.length;
  const next = (((v.me + v.direction) % n) + n) % n;
  const threat = v.counts[next] <= 2;
  const cards = v.hand.filter((c) => playable.includes(c.id));
  // Without specialFinish, keep a number for last.
  const lastSpecial = !v.rules.specialFinish && v.hand.length === 2;
  const score = (c: ScartinoCard) => {
    if (lastSpecial && typeof c.face !== 'number') return 100;
    if (c.face === 'cambia4') return threat || v.pending > 0 ? 50 : -20;
    if (c.face === 'cambia') return -10;
    if (typeof c.face === 'number') return c.face + (c.color === v.color ? 2 : 0);
    // Actions: more useful when the next player is about to go out.
    return (threat ? 30 : 8) + (isDrawCard(c) ? 2 : 0);
  };
  const best = Math.max(...cards.map(score));
  const options = cards.filter((c) => score(c) === best);
  const card = options[Math.floor(Math.random() * options.length)];
  return { type: 'play', ...cpuDiscard(v, card, forget) };
}

/** Twin card the CPU plays right away, if it has one. */
export function scartinoCpuTwin(v: ScartinoView, forget = 0.15): ScartinoMove | null {
  const twins = scartinoTwins(v);
  if (twins.length === 0) return null;
  const card = v.hand.find((c) => c.id === twins[0])!;
  return { type: 'twin', ...cpuDiscard(v, card, forget) };
}

/** Opponent the CPU can catch (who is left with one card without saying it). */
export function scartinoCatchable(v: ScartinoView): number | null {
  if (v.winner !== null || v.me < 0) return null;
  const i = v.exposed.findIndex((e, p) => e && p !== v.me);
  return i < 0 ? null : i;
}
