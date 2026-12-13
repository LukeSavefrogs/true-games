import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { NCC_WORDS } from './ncc-words';

export type NccCategory = keyof typeof NCC_WORDS;

/** Every category, in the order of the form. */
export const NCC_CATEGORIES: readonly NccCategory[] = ['nomi', 'cose', 'citta', 'animali', 'mestieri', 'cibi', 'vip', 'colori'];
/** Categories on by default; the others are extras to turn on. */
export const NCC_BASE: readonly NccCategory[] = ['nomi', 'cose', 'citta', 'animali'];

export const NCC_CATEGORY_LABELS: Record<NccCategory, string> = {
  nomi: msg('Nomi'),
  cose: msg('Cose'),
  citta: msg('Città'),
  animali: msg('Animali'),
  mestieri: msg('Mestieri'),
  cibi: msg('Cibi'),
  vip: msg('VIP'),
  colori: msg('Colori'),
};

/** The 21 letters of the Italian alphabet. */
export const NCC_LETTERS = 'ABCDEFGHILMNOPQRSTUVZ'.split('');
/** Time left to the opponent after a STOP, in seconds. */
export const NCC_STOP_SECONDS = 5;
/** How long the results of a round stay on screen before the next one, in seconds. */
export const NCC_REVIEW_SECONDS = 15;
export const NCC_ANSWER_MAX = 40;
/** Points of a valid word: written by one player only, or by both. */
export const NCC_POINTS = { unique: 10, shared: 5 } as const;

/** Id of the option that turns a category on. */
export const nccCategoryOption = (c: NccCategory) => `cat_${c}`;

export const NCC_OPTIONS: readonly GameOption[] = [
  {
    id: 'seconds',
    label: msg('Tempo per round'),
    default: '60',
    choices: [
      { value: '30', label: msg('30 secondi') },
      { value: '60', label: msg('60 secondi') },
      { value: '90', label: msg('90 secondi') },
    ],
  },
  {
    id: 'rounds',
    label: msg('Numero di round'),
    default: '5',
    choices: [
      { value: '3', label: msg('3 round (3 lettere)') },
      { value: '5', label: msg('5 round (5 lettere)') },
      { value: '7', label: msg('7 round (7 lettere)') },
    ],
  },
  ...NCC_CATEGORIES.map(
    (c): GameOption => ({
      id: nccCategoryOption(c),
      label: NCC_CATEGORY_LABELS[c],
      description: NCC_BASE.includes(c) ? msg('Categoria base') : msg('Categoria extra'),
      default: NCC_BASE.includes(c),
    }),
  ),
  {
    id: 'stop',
    label: msg('Tasto STOP'),
    // The number is NCC_STOP_SECONDS (checked by the tests).
    description: msg('Chi compila tutte le categorie può premere STOP: all’avversario restano 5 secondi.'),
    default: false,
  },
];

/** A player's words in a round, by category. */
export type NccAnswers = Partial<Record<NccCategory, string>>;

export interface NccCell {
  answer: string;
  valid: boolean;
  points: number;
}

export interface NccRound {
  letter: string;
  /** For each player, one cell per category (in the order of `categories`). */
  cells: [NccCell[], NccCell[]];
  points: [number, number];
  /** Who pressed STOP, if anyone. */
  stoppedBy: number | null;
}

export type NccPhase = 'play' | 'review' | 'over';

export interface NccState {
  players: PlayerId[];
  categories: NccCategory[];
  rounds: number;
  seconds: number;
  stop: boolean;
  phase: NccPhase;
  /** Letter of the round being played (or just played). */
  letter: string;
  /** Words written so far in this round: secret until it ends. */
  answers: [NccAnswers, NccAnswers];
  /** Who has handed in their words (with "Ho finito" or STOP). */
  done: [boolean, boolean];
  /** Who is ready for the next round, while reviewing the results. */
  ready: [boolean, boolean];
  stoppedBy: number | null;
  /** End of the round, or of the review (ms since the epoch). */
  deadline: number | null;
  history: NccRound[];
  totals: [number, number];
}

export type NccMove = { answers: NccAnswers; done?: boolean; stop?: boolean } | { next: true };

/** Uppercase letters only: no accents, spaces, apostrophes or dots. */
export function nccNormalize(word: string): string {
  return word
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/**
 * Accepted spellings of a dictionary entry, mapped to the entry: famous
 * people also by surname ("Alighieri", "van Gogh" or "Gogh").
 */
function spellings(category: NccCategory, entry: string): string[] {
  const words = entry.split(/\s+/);
  if (category !== 'vip' || words.length < 2) return [entry];
  return [entry, words.slice(1).join(' '), words[words.length - 1]];
}

let index: Map<NccCategory, Map<string, string>> | null = null;

function dictionary(category: NccCategory): Map<string, string> {
  index ??= new Map(
    NCC_CATEGORIES.map((c) => {
      const map = new Map<string, string>();
      for (const entry of NCC_WORDS[c]) {
        const key = nccNormalize(entry);
        for (const s of spellings(c, entry)) {
          const n = nccNormalize(s);
          if (n && !map.has(n)) map.set(n, key);
        }
      }
      return [c, map];
    }),
  );
  return index.get(category)!;
}

/**
 * Checks a word: valid if it starts with the letter and is in the category's
 * dictionary. `key` identifies the entry, so the same word written in two
 * ways (e.g. "Alighieri" and "Dante Alighieri") counts as the same.
 */
export function nccCheck(category: NccCategory, word: string, letter: string): { valid: boolean; key: string | null } {
  const n = nccNormalize(word);
  if (!n.startsWith(letter)) return { valid: false, key: null };
  const key = dictionary(category).get(n) ?? null;
  return { valid: key !== null, key };
}

/** Dictionary entries of a category that can be written for the letter. */
export function nccWordsFor(category: NccCategory, letter: string): string[] {
  const out: string[] = [];
  for (const entry of NCC_WORDS[category]) {
    const s = spellings(category, entry).find((x) => nccNormalize(x).startsWith(letter));
    if (s) out.push(s);
  }
  return out;
}

/**
 * Letters that can come out with these categories: those with at least two
 * words in each of them (so H, for instance, almost never comes out).
 */
export function nccLetters(categories: readonly NccCategory[]): string[] {
  return NCC_LETTERS.filter((l) => categories.every((c) => nccWordsFor(c, l).length >= 2));
}

const randomOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A new letter, never one already played in this game. */
function drawLetter(categories: readonly NccCategory[], used: readonly string[]): string {
  const fresh = (letters: string[]) => letters.filter((l) => !used.includes(l));
  const pool = [fresh(nccLetters(categories)), fresh(NCC_LETTERS)].find((p) => p.length > 0) ?? NCC_LETTERS;
  return randomOf(pool);
}

/** Scores a finished round: 10 for a valid word, 5 each if both wrote the same one, 0 otherwise. */
export function nccScore(categories: readonly NccCategory[], letter: string, answers: [NccAnswers, NccAnswers]): NccRound['cells'] {
  const cells: NccRound['cells'] = [[], []];
  for (const c of categories) {
    const words = answers.map((a) => (a[c] ?? '').trim());
    const checks = words.map((w) => nccCheck(c, w, letter));
    const same = checks[0].valid && checks[1].valid && checks[0].key === checks[1].key;
    for (const i of [0, 1]) {
      const points = !checks[i].valid ? 0 : same ? NCC_POINTS.shared : NCC_POINTS.unique;
      cells[i].push({ answer: words[i], valid: checks[i].valid, points });
    }
  }
  return cells;
}

const sum = (cells: NccCell[]) => cells.reduce((n, c) => n + c.points, 0);

function startRound(s: NccState, now: number): NccState {
  return {
    ...s,
    phase: 'play',
    letter: drawLetter(s.categories, s.history.map((r) => r.letter)),
    answers: [{}, {}],
    done: [false, false],
    ready: [false, false],
    stoppedBy: null,
    deadline: now + s.seconds * 1000,
  };
}

/** Time is up (or both are done): the round is scored. */
function endRound(s: NccState, now: number): NccState {
  const cells = nccScore(s.categories, s.letter, s.answers);
  const points: [number, number] = [sum(cells[0]), sum(cells[1])];
  const history = [...s.history, { letter: s.letter, cells, points, stoppedBy: s.stoppedBy }];
  const totals: [number, number] = [s.totals[0] + points[0], s.totals[1] + points[1]];
  const over = history.length >= s.rounds;
  return {
    ...s,
    history,
    totals,
    phase: over ? 'over' : 'review',
    ready: [false, false],
    deadline: over ? null : now + NCC_REVIEW_SECONDS * 1000,
  };
}

/** Keeps known categories only, as trimmed text no longer than NCC_ANSWER_MAX. */
function cleanAnswers(categories: readonly NccCategory[], raw: unknown): NccAnswers | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const out: NccAnswers = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!categories.includes(k as NccCategory) || typeof v !== 'string' || v.length > NCC_ANSWER_MAX) return null;
    const word = v.replace(/\s+/g, ' ').trim();
    if (word) out[k as NccCategory] = word;
  }
  return out;
}

/** Every category has a word: STOP can be pressed. */
export const nccComplete = (categories: readonly NccCategory[], answers: NccAnswers) =>
  categories.every((c) => (answers[c] ?? '').trim() !== '');

/**
 * The computer's words: for each category, with probability `skill`, a random
 * dictionary word for the letter (it doesn't know them all).
 */
export function nccCpuAnswers(s: Pick<NccState, 'categories' | 'letter'>, skill = 0.75): NccAnswers {
  const out: NccAnswers = {};
  for (const c of s.categories) {
    const words = nccWordsFor(c, s.letter);
    if (words.length > 0 && Math.random() < skill) {
      const w = randomOf(words);
      out[c] = w.charAt(0).toUpperCase() + w.slice(1);
    }
  }
  return out;
}

const fail = (error: string): MoveCheck<NccMove> => ({ ok: false, error });

export const ncc: TurnBasedGame<NccState, NccMove> = {
  id: 'ncc',
  minPlayers: 2,
  maxPlayers: 2,
  options: NCC_OPTIONS,

  setup(players, options?: GameOptions) {
    const seconds = Number(options?.seconds);
    const rounds = Number(options?.rounds);
    const chosen = NCC_CATEGORIES.filter((c) => options?.[nccCategoryOption(c)] ?? NCC_BASE.includes(c));
    const s: NccState = {
      players: players.slice(0, 2),
      // With no category chosen, the four classic ones.
      categories: chosen.length > 0 ? chosen : [...NCC_BASE],
      rounds: [3, 5, 7].includes(rounds) ? rounds : 5,
      seconds: [30, 60, 90].includes(seconds) ? seconds : 60,
      stop: options?.stop === true,
      phase: 'play',
      letter: '',
      answers: [{}, {}],
      done: [false, false],
      ready: [false, false],
      stoppedBy: null,
      deadline: null,
      history: [],
      totals: [0, 0],
    };
    return startRound(s, Date.now());
  },

  // Both write at the same time.
  currentPlayer: () => null,

  checkMove(s, move, player) {
    if (s.phase === 'over') return fail(msg('La partita è finita'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non sei in questa partita'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as { answers?: unknown; done?: unknown; stop?: unknown; next?: unknown };
    if (s.phase === 'review') {
      if (m.next !== true) return fail(msg('Il round è finito'));
      if (s.ready[me]) return fail(msg('Sei già pronto'));
      return { ok: true, move: { next: true } };
    }
    if (s.done[me]) return fail(msg('Hai già consegnato le tue parole'));
    const answers = cleanAnswers(s.categories, m.answers);
    if (!answers) return fail(msg('Mossa non valida'));
    if (m.stop === true) {
      if (!s.stop) return fail(msg('Il tasto STOP non è attivo'));
      if (!nccComplete(s.categories, answers)) return fail(msg('Compila tutte le categorie prima di premere STOP'));
      return { ok: true, move: { answers, stop: true } };
    }
    return { ok: true, move: { answers, done: m.done === true } };
  },

  applyMove(s, move, player) {
    const me = s.players.indexOf(player);
    const now = Date.now();
    if ('next' in move) {
      const ready = s.ready.slice() as NccState['ready'];
      ready[me] = true;
      return ready.every(Boolean) ? startRound(s, now) : { ...s, ready };
    }
    const answers = s.answers.slice() as NccState['answers'];
    answers[me] = move.answers;
    const done = s.done.slice() as NccState['done'];
    if (move.done || move.stop) done[me] = true;
    let next: NccState = { ...s, answers, done };
    if (move.stop && s.stoppedBy === null) {
      next = { ...next, stoppedBy: me, deadline: Math.min(s.deadline ?? Infinity, now + NCC_STOP_SECONDS * 1000) };
    }
    return done.every(Boolean) ? endRound(next, now) : next;
  },

  result(s): GameResult | null {
    if (s.phase !== 'over') return null;
    const [a, b] = s.totals;
    return { winners: a === b ? [] : [s.players[a > b ? 0 : 1]] };
  },

  participants: (s) => s.players,

  playerView: (s, viewer) => nccView(s, viewer),

  deadline: (s) => (s.phase === 'over' ? null : s.deadline),

  expire(s, now) {
    if (s.phase === 'over' || s.deadline === null || s.deadline > now) return s;
    return s.phase === 'play' ? endRound(s, now) : startRound(s, now);
  },
};

export interface NccView {
  players: PlayerId[];
  /** The viewer's index, -1 for spectators. */
  me: number;
  categories: NccCategory[];
  rounds: number;
  seconds: number;
  stop: boolean;
  phase: NccPhase;
  /** Number of the round being played or reviewed (from 1). */
  round: number;
  letter: string;
  /** The viewer's own words this round (as last sent). */
  mine: NccAnswers;
  /** How many categories each one has filled in (the words stay secret). */
  filled: [number, number];
  done: [boolean, boolean];
  ready: [boolean, boolean];
  stoppedBy: number | null;
  history: NccRound[];
  totals: [number, number];
  /** Time left in the round, or before the next one (ms). */
  timeLeft: number | null;
}

/** What a player sees: the opponent's words stay hidden until the round ends. */
export function nccView(s: NccState, viewer: PlayerId | null, now = Date.now()): NccView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const count = (a: NccAnswers) => s.categories.filter((c) => a[c]).length;
  return {
    players: s.players,
    me,
    categories: s.categories,
    rounds: s.rounds,
    seconds: s.seconds,
    stop: s.stop,
    phase: s.phase,
    round: s.phase === 'play' ? s.history.length + 1 : s.history.length,
    letter: s.letter,
    mine: me >= 0 ? s.answers[me] : {},
    filled: [count(s.answers[0]), count(s.answers[1])],
    done: s.done,
    ready: s.ready,
    stoppedBy: s.stoppedBy,
    history: s.history,
    totals: s.totals,
    timeLeft: s.deadline === null || s.phase === 'over' ? null : Math.max(0, s.deadline - now),
  };
}
