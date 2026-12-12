import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';

/**
 * Scartino: scarta una carta dello stesso colore o simbolo di quella in cima.
 * Chi resta con una carta deve dire "Scartino!", altrimenti può essere colto
 * dagli avversari e pesca 2 carte. Vince chi finisce le carte.
 */

export const SCARTINO_COLORS = 4;
export const SCARTINO_HAND = 7;
export const SCARTINO_PENALTY = 2;

export type ScartinoAction = 'salta' | 'inverti' | 'pesca2' | 'cambia' | 'cambia4';
/** Numero da 0 a 9 oppure azione. */
export type ScartinoFace = number | ScartinoAction;

export interface ScartinoCard {
  id: number;
  /** 0..3; null per le carte Cambia colore. */
  color: number | null;
  face: ScartinoFace;
}

/** Varianti di regola scelte prima della partita. */
export interface ScartinoRules {
  /** Si può pescare anche avendo una carta giocabile. */
  freeDraw: boolean;
  /** Pesca 2 su Pesca 2 e +4 su +4 si accumulano. */
  stacking: boolean;
  /** Una carta identica all'ultima scartata si gioca anche fuori turno. */
  twinCard: boolean;
}

export const SCARTINO_OPTIONS: readonly GameOption[] = [
  {
    id: 'freeDraw',
    label: 'Pesca libera',
    description: 'Puoi pescare anche se hai una carta da giocare.',
    default: false,
  },
  {
    id: 'stacking',
    label: 'Accumulo',
    description: 'Rispondi a un Pesca 2 con un Pesca 2 e a un +4 con un +4: chi non risponde pesca il totale e salta il turno.',
    default: false,
  },
  {
    id: 'twinCard',
    label: 'Carta gemella',
    description: 'Chi ha una carta identica a quella appena scartata può giocarla subito, anche fuori turno: il gioco riprende da lui.',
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
  /** Pila degli scarti: l'ultima è quella in cima. */
  discard: ScartinoCard[];
  /** Colore attivo (scelto con le carte Cambia colore). */
  color: number;
  turn: number;
  direction: 1 | -1;
  /** Carta appena pescata che si può ancora giocare (id); null = nessuna. */
  drawn: number | null;
  /** Accumulo: carte da pescare per chi non risponde (0 = nessuno). */
  pending: number;
  /** Chi ha appena scartato la carta in cima, finché si può rispondere con una gemella. */
  twinFrom: number | null;
  /** Chi ha dichiarato "Scartino!". */
  called: boolean[];
  /** Chi è rimasto con una carta senza dichiararlo e può essere colto. */
  exposed: boolean[];
  last: ScartinoEvent | null;
  /** Cresce a ogni mossa: utile per animare l'interfaccia. */
  seq: number;
  winner: number | null;
}

/** Ciò che vede un giocatore (o uno spettatore): niente mani altrui né mazzo. */
export interface ScartinoView {
  players: PlayerId[];
  rules: ScartinoRules;
  /** Indice di chi guarda; -1 = spettatore. */
  me: number;
  /** Mano di chi guarda (vuota per lo spettatore). */
  hand: ScartinoCard[];
  counts: number[];
  deckCount: number;
  discardCount: number;
  top: ScartinoCard;
  color: number;
  turn: number;
  direction: 1 | -1;
  /** Carta appena pescata e giocabile: solo per chi è di turno. */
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
  /** Carta gemella, giocata anche fuori turno. */
  | { type: 'twin'; card: number; color?: number; call?: boolean }
  | { type: 'draw' }
  | { type: 'pass' }
  | { type: 'call' }
  | { type: 'catch'; target: number };

export const isWild = (c: ScartinoCard) => c.color === null;
const isDrawCard = (c: ScartinoCard) => c.face === 'pesca2' || c.face === 'cambia4';
const sameCard = (a: ScartinoCard, b: ScartinoCard) => a.color === b.color && a.face === b.face;

/** Mazzo da 108 carte: per colore uno 0, due di ogni numero e azione; 4+4 Cambia colore. */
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

/** Si può scartare `card` su `top` con il colore attivo `color`? */
export const scartinoCanPlay = (card: ScartinoCard, top: ScartinoCard, color: number) =>
  isWild(card) || card.color === color || card.face === top.face;

/** Come sopra, ma con un accumulo in corso si può solo rispondere con la stessa carta. */
const canPlayNow = (s: Pick<ScartinoState, 'pending' | 'color'>, card: ScartinoCard, top: ScartinoCard) =>
  s.pending > 0 ? card.face === top.face : scartinoCanPlay(card, top, s.color);

const top = (s: ScartinoState) => s.discard[s.discard.length - 1];

const step = (s: ScartinoState, from: number, by = 1) => {
  const n = s.players.length;
  return (((from + s.direction * by) % n) + n) % n;
};

/** Pesca `count` carte per `player`, rimescolando gli scarti se serve (muta `s`). */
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
 * Passa il turno da `from` a `next`: chi inizia un nuovo turno non può più
 * essere colto (se rigioca subito, come con Salta in due, resta scoperto).
 */
function giveTurn(s: ScartinoState, from: number, next: number) {
  s.turn = next;
  s.drawn = null;
  if (next !== from) s.exposed[next] = false;
}

/** Scarta `card` dalla mano di `me` e ne applica l'effetto (muta `s`). */
function discard(s: ScartinoState, me: number, cardId: number, color: number | undefined, call: boolean, twin: boolean) {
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
      // In due, Inverti fa rigiocare chi l'ha scartata.
      next = n === 2 ? me : step(s, me);
      break;
    case 'salta':
      event.victim = next;
      next = step(s, me, 2);
      break;
    case 'pesca2':
    case 'cambia4': {
      const amount = card.face === 'pesca2' ? 2 : 4;
      // Con l'accumulo il prossimo può rispondere: pesca solo se non lo fa.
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

/** Controlla colore e "Scartino!" di una carta da scartare (comune a play e twin). */
function discardExtras(
  card: ScartinoCard,
  m: Record<string, unknown>,
): { error: string; extras?: undefined } | { error?: undefined; extras: { color?: number; call?: boolean } } {
  let color: number | undefined;
  if (isWild(card)) {
    if (!isIndex(m.color, SCARTINO_COLORS)) return { error: 'Scegli un colore' };
    color = m.color;
  }
  if (m.call !== undefined && typeof m.call !== 'boolean') return { error: 'Mossa non valida' };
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
    // La prima carta scoperta è un numero: le altre tornano in fondo al mazzo.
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
    if (s.winner !== null) return fail('La partita è finita');
    const me = s.players.indexOf(player);
    if (me < 0) return fail('Non partecipi a questa partita');
    if (typeof move !== 'object' || move === null) return fail('Mossa non valida');
    const m = move as Record<string, unknown>;
    const hand = s.hands[me];

    switch (m.type) {
      case 'call':
        if (s.called[me]) return fail('Hai già detto Scartino!');
        if (hand.length === 1 || (hand.length === 2 && s.turn === me)) return { ok: true, move: { type: 'call' } };
        return fail('Puoi dire Scartino! solo quando ti resta una carta');

      case 'catch': {
        if (!isIndex(m.target, s.players.length) || m.target === me) return fail('Giocatore non valido');
        if (!s.exposed[m.target]) return fail('Non puoi coglierlo adesso');
        return { ok: true, move: { type: 'catch', target: m.target } };
      }

      case 'twin': {
        if (!s.rules.twinCard) return fail('La carta gemella non è attiva');
        if (s.twinFrom === null) return fail('Troppo tardi per la carta gemella');
        if (s.twinFrom === me) return fail("Hai appena scartato tu");
        const card = hand.find((c) => c.id === m.card);
        if (!card) return fail('Non hai questa carta');
        if (!sameCard(card, top(s))) return fail('La carta non è identica a quella scartata');
        const r = discardExtras(card, m);
        if (r.error) return fail(r.error);
        return { ok: true, move: { type: 'twin', card: card.id, ...r.extras } };
      }
    }

    if (s.turn !== me) return fail('Non è il tuo turno');
    switch (m.type) {
      case 'draw':
        if (s.drawn !== null) return fail('Hai già pescato: gioca la carta o passa');
        if (s.pending === 0 && !s.rules.freeDraw && hand.some((c) => scartinoCanPlay(c, top(s), s.color))) {
          return fail('Hai una carta da giocare');
        }
        return { ok: true, move: { type: 'draw' } };

      case 'pass':
        if (s.drawn === null) return fail('Puoi passare solo dopo aver pescato');
        return { ok: true, move: { type: 'pass' } };

      case 'play': {
        const card = hand.find((c) => c.id === m.card);
        if (!card) return fail('Non hai questa carta');
        if (s.drawn !== null && card.id !== s.drawn) return fail('Puoi giocare solo la carta pescata');
        if (!canPlayNow(s, card, top(s))) {
          return fail(s.pending > 0 ? 'Rispondi con la stessa carta o pesca' : 'Questa carta non si può scartare');
        }
        const r = discardExtras(card, m);
        if (r.error) return fail(r.error);
        return { ok: true, move: { type: 'play', card: card.id, ...r.extras } };
      }
    }
    return fail('Mossa non valida');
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
        // Accumulo: chi non risponde pesca il totale e salta il turno.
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
        // Il gioco riprende da chi ha giocato la gemella.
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

/** Vista di `viewer` (null = spettatore): usata dal server e dalle partite locali. */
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

/** Carte di chi guarda che si possono scartare adesso. */
export function scartinoPlayable(v: ScartinoView): number[] {
  if (v.winner !== null || v.me < 0 || v.turn !== v.me) return [];
  return v.hand
    .filter((c) => (v.drawn === null || c.id === v.drawn) && canPlayNow(v, c, v.top))
    .map((c) => c.id);
}

/** Carte gemelle di chi guarda, giocabili anche fuori turno. */
export function scartinoTwins(v: ScartinoView): number[] {
  if (!v.rules.twinCard || v.winner !== null || v.me < 0 || v.twinFrom === null || v.twinFrom === v.me) return [];
  return v.hand.filter((c) => sameCard(c, v.top)).map((c) => c.id);
}

/** Chi guarda può pescare adesso? */
export function scartinoCanDraw(v: ScartinoView): boolean {
  if (v.winner !== null || v.me < 0 || v.turn !== v.me || v.drawn !== null) return false;
  return v.pending > 0 || v.rules.freeDraw || scartinoPlayable(v).length === 0;
}

/** Colore più presente in mano (a caso se non ci sono carte colorate). */
export function scartinoBestColor(hand: ScartinoCard[]): number {
  const count = Array<number>(SCARTINO_COLORS).fill(0);
  for (const c of hand) if (c.color !== null) count[c.color]++;
  const max = Math.max(...count);
  const best = count.flatMap((n, i) => (n === max ? [i] : []));
  return best[Math.floor(Math.random() * best.length)];
}

/** Scarto di `card` con colore e "Scartino!" scelti dalla CPU. */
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
 * Mossa della CPU di turno, a partire dalla sua vista. `forget` = probabilità
 * di scordarsi di dire Scartino!.
 */
export function scartinoCpuMove(v: ScartinoView, forget = 0.15): ScartinoMove {
  const playable = scartinoPlayable(v);
  if (playable.length === 0) return v.drawn !== null ? { type: 'pass' } : { type: 'draw' };

  const n = v.players.length;
  const next = (((v.me + v.direction) % n) + n) % n;
  const threat = v.counts[next] <= 2;
  const cards = v.hand.filter((c) => playable.includes(c.id));
  const score = (c: ScartinoCard) => {
    if (c.face === 'cambia4') return threat || v.pending > 0 ? 50 : -20;
    if (c.face === 'cambia') return -10;
    if (typeof c.face === 'number') return c.face + (c.color === v.color ? 2 : 0);
    // Azioni: più utili quando il prossimo sta per chiudere.
    return (threat ? 30 : 8) + (isDrawCard(c) ? 2 : 0);
  };
  const best = Math.max(...cards.map(score));
  const options = cards.filter((c) => score(c) === best);
  const card = options[Math.floor(Math.random() * options.length)];
  return { type: 'play', ...cpuDiscard(v, card, forget) };
}

/** Carta gemella che la CPU gioca subito, se ne ha una. */
export function scartinoCpuTwin(v: ScartinoView, forget = 0.15): ScartinoMove | null {
  const twins = scartinoTwins(v);
  if (twins.length === 0) return null;
  const card = v.hand.find((c) => c.id === twins[0])!;
  return { type: 'twin', ...cpuDiscard(v, card, forget) };
}

/** Avversario che la CPU può cogliere (chi è rimasto con una carta senza dirlo). */
export function scartinoCatchable(v: ScartinoView): number | null {
  if (v.winner !== null || v.me < 0) return null;
  const i = v.exposed.findIndex((e, p) => e && p !== v.me);
  return i < 0 ? null : i;
}
