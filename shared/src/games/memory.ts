import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

export type Seat = 0 | 1;
export type MemorySize = '4x4' | '6x6' | '8x6';
export type MemoryTheme = 'animals' | 'emoji' | 'flags' | 'food' | 'sport' | 'monuments';
/** After a pair: the same player goes on ("extra") or the turn always passes ("alternate"). */
export type MemoryTurns = 'extra' | 'alternate';
export type MemoryTimer = 'none' | 'turn15' | 'turn30';

/** Columns × rows of each grid. */
export const MEMORY_SIZES: Record<MemorySize, readonly [number, number]> = {
  '4x4': [4, 4],
  '6x6': [6, 6],
  '8x6': [8, 6],
};
export const MEMORY_THEMES: readonly MemoryTheme[] = ['animals', 'emoji', 'flags', 'food', 'sport', 'monuments'];
/** Pictures in every theme: enough for the biggest grid. */
export const MEMORY_SYMBOLS = 24;
/** Seconds for each attempt (two cards): when they run out, the turn passes. */
export const MEMORY_TURN_SECONDS: Record<'turn15' | 'turn30', number> = { turn15: 15, turn30: 30 };
/** How long the two cards of an attempt stay face up before closing (or leaving the table). */
export const MEMORY_REVEAL_MS = 1200;

// The numbers in the labels are the constants above (checked by the tests).
export const MEMORY_OPTIONS: readonly GameOption[] = [
  {
    id: 'size',
    label: msg('Griglia'),
    default: '4x4',
    choices: [
      { value: '4x4', label: msg('Rapida (4×4, 8 coppie)') },
      { value: '6x6', label: msg('Classica (6×6, 18 coppie)') },
      { value: '8x6', label: msg('Sfida lunga (8×6, 24 coppie)') },
    ],
  },
  {
    id: 'theme',
    label: msg('Tema'),
    default: 'animals',
    choices: [
      { value: 'animals', label: msg('Animali') },
      { value: 'emoji', label: msg('Emoji') },
      { value: 'flags', label: msg('Bandiere') },
      { value: 'food', label: msg('Cibi') },
      { value: 'sport', label: msg('Sport') },
      { value: 'monuments', label: msg('Monumenti') },
    ],
  },
  {
    id: 'turns',
    label: msg('Turni'),
    default: 'extra',
    choices: [
      { value: 'extra', label: msg('Classica: chi trova una coppia rigioca') },
      { value: 'alternate', label: msg('Turni alternati: un tentativo a testa') },
    ],
  },
  {
    id: 'timer',
    label: msg('Tempo'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('Senza limiti') },
      { value: 'turn15', label: msg('A tempo: 15 secondi per turno') },
      { value: 'turn30', label: msg('A tempo: 30 secondi per turno') },
    ],
  },
];

export interface MemoryAttempt {
  cells: [number, number];
  seat: Seat;
  match: boolean;
}

export interface MemoryState {
  players: PlayerId[]; // players[0] starts
  cols: number;
  rows: number;
  theme: MemoryTheme;
  turns: MemoryTurns;
  timer: MemoryTimer;
  /** Picture of each card (0 … MEMORY_SYMBOLS - 1), row by row: secret while face down. */
  cards: number[];
  /** Who found each card, null while it's on the table. */
  owner: (Seat | null)[];
  scores: [number, number];
  turn: Seat;
  /** Cards turned in the current attempt (at most one: the second ends it). */
  flipped: number[];
  /** The last attempt with two cards, shown face up for a moment; null after a time out. */
  last: MemoryAttempt | null;
  /** Finished attempts (or turns lost to the time limit). */
  attempts: number;
  /** The last turn ended because time ran out. */
  auto: boolean;
  /** Indices of the winners when the game is over (empty = draw). */
  winners: Seat[] | null;
  /** When the current attempt times out (ms since the epoch). */
  deadline: number | null;
  /** When the missed pair of `last` turns back over: its pictures are secret again. */
  hideAt: number | null;
}

export interface MemoryMove {
  cell: number;
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

function shuffle<T>(items: T[], random: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Cards for `pairs` pairs: pictures picked at random from the theme, then shuffled. */
export function memoryDeal(pairs: number, random = Math.random): number[] {
  const symbols = shuffle(
    Array.from({ length: MEMORY_SYMBOLS }, (_, i) => i),
    random,
  ).slice(0, pairs);
  return shuffle([...symbols, ...symbols], random);
}

/**
 * The timer starts after the cards of the last attempt are shown,
 * since nobody can play while they are face up.
 */
function deadlineFor(timer: MemoryTimer, now: number, reveal: boolean): number | null {
  return timer === 'none' ? null : now + (reveal ? MEMORY_REVEAL_MS : 0) + MEMORY_TURN_SECONDS[timer] * 1000;
}

function finish(s: MemoryState): MemoryState {
  if (s.owner.some((o) => o === null)) return s;
  const [a, b] = s.scores;
  return { ...s, winners: a > b ? [0] : b > a ? [1] : [], deadline: null };
}

/** Turns a card (move already checked). */
function flip(s: MemoryState, cell: number, now: number): MemoryState {
  if (!s.flipped.length) return { ...s, flipped: [cell], last: null, auto: false, hideAt: null };
  const first = s.flipped[0];
  const match = s.cards[first] === s.cards[cell];
  const owner = match ? s.owner.map((o, i) => (i === first || i === cell ? s.turn : o)) : s.owner;
  const scores = match ? (s.scores.map((n, i) => (i === s.turn ? n + 1 : n)) as [number, number]) : s.scores;
  const turn = match && s.turns === 'extra' ? s.turn : ((1 - s.turn) as Seat);
  return finish({
    ...s,
    owner,
    scores,
    turn,
    flipped: [],
    last: { cells: [first, cell], seat: s.turn, match },
    attempts: s.attempts + 1,
    auto: false,
    deadline: deadlineFor(s.timer, now, true),
    hideAt: match ? null : now + MEMORY_REVEAL_MS,
  });
}

const fail = (error: string): MoveCheck<MemoryMove> => ({ ok: false, error });

export const memory: TurnBasedGame<MemoryState, MemoryMove> = {
  id: 'memory',
  minPlayers: 2,
  maxPlayers: 2,
  options: MEMORY_OPTIONS,

  setup(players, options?: GameOptions) {
    const size = pick<MemorySize>(options?.size, Object.keys(MEMORY_SIZES) as MemorySize[], '4x4');
    const [cols, rows] = MEMORY_SIZES[size];
    const timer = pick<MemoryTimer>(options?.timer, ['none', 'turn15', 'turn30'], 'none');
    const cards = memoryDeal((cols * rows) / 2);
    return {
      players: players.slice(0, 2),
      cols,
      rows,
      theme: pick(options?.theme, MEMORY_THEMES, 'animals'),
      turns: pick<MemoryTurns>(options?.turns, ['extra', 'alternate'], 'extra'),
      timer,
      cards,
      owner: cards.map(() => null),
      scores: [0, 0],
      turn: 0,
      flipped: [],
      last: null,
      attempts: 0,
      auto: false,
      winners: null,
      deadline: deadlineFor(timer, Date.now(), false),
      hideAt: null,
    };
  },

  currentPlayer: (s) => (s.winners ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    const cell = typeof move === 'object' && move !== null ? (move as { cell?: unknown }).cell : undefined;
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell >= s.cards.length) {
      return fail(msg('Mossa non valida'));
    }
    if (s.owner[cell] !== null || s.flipped.includes(cell)) return fail(msg('Carta già scoperta'));
    return { ok: true, move: { cell } };
  },

  applyMove: (s, { cell }) => flip(s, cell, Date.now()),

  result: (s): GameResult | null => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s) => memoryView(s),

  deadline: (s) => (s.winners ? null : nextDeadline(s)),

  expire(s, now) {
    if (s.winners) return s;
    // The missed pair closes: its pictures are no longer sent to anyone.
    if (s.hideAt !== null && s.hideAt <= now) s = { ...s, last: null, hideAt: null };
    if (s.deadline === null || s.deadline > now) return s;
    // Out of time: the card turned (if any) closes and the turn passes.
    return {
      ...s,
      turn: (1 - s.turn) as Seat,
      flipped: [],
      last: null,
      attempts: s.attempts + 1,
      auto: true,
      deadline: deadlineFor(s.timer, now, false),
      hideAt: null,
    };
  },
};

/** The first of the turn's time limit and the end of the reveal of a missed pair. */
function nextDeadline(s: MemoryState): number | null {
  const times = [s.deadline, s.hideAt].filter((t): t is number => t !== null);
  return times.length ? Math.min(...times) : null;
}

export interface MemoryView extends Omit<MemoryState, 'cards'> {
  /** Picture of the cards that can be seen (found, turned, or in the last attempt); null = face down. */
  cards: (number | null)[];
  /** Time left for the current attempt (ms). */
  turnLeft: number | null;
}

/** The state without the pictures of the cards face down. */
export function memoryView(s: MemoryState, now = Date.now()): MemoryView {
  const seen = new Set([...s.flipped, ...(s.last?.cells ?? [])]);
  return {
    ...s,
    cards: s.cards.map((c, i) => (s.owner[i] !== null || seen.has(i) ? c : null)),
    turnLeft: s.winners === null && s.deadline !== null ? Math.max(0, s.deadline - now) : null,
  };
}

/* Computer: it remembers some of the cards it sees, then uses what it remembers. */

/** What the computer remembers: picture of each card it has seen. */
export type MemoryRecall = Map<number, number>;

/**
 * Adds the cards face up in `view` to the computer's recall, each with
 * probability `chance`; forgets the cards that left the table.
 */
export function memoryRemember(
  recall: MemoryRecall,
  view: Pick<MemoryView, 'cards' | 'owner'>,
  chance: number,
  random = Math.random,
): MemoryRecall {
  const next = new Map(recall);
  view.cards.forEach((c, i) => {
    if (view.owner[i] !== null) next.delete(i);
    else if (c !== null && !next.has(i) && random() < chance) next.set(i, c);
  });
  return next;
}

/** Computer move: a pair it remembers if it can, otherwise a card it hasn't seen yet. */
export function memoryCpuMove(
  view: Pick<MemoryView, 'cards' | 'owner' | 'flipped'>,
  recall: MemoryRecall,
  random = Math.random,
): number {
  const closed = view.owner.flatMap((o, i) => (o === null && !view.flipped.includes(i) ? [i] : []));
  const known = closed.filter((i) => recall.has(i));
  const any = (cells: number[]) => cells[Math.floor(random() * cells.length)];
  const fresh = closed.filter((i) => !recall.has(i));
  if (view.flipped.length) {
    const picture = view.cards[view.flipped[0]];
    const twin = known.find((i) => recall.get(i) === picture);
    if (twin !== undefined) return twin;
  } else {
    const pair = known.find((i) => known.some((j) => j !== i && recall.get(j) === recall.get(i)));
    if (pair !== undefined) return pair;
  }
  return any(fresh.length ? fresh : closed);
}
