import type { GameOption, GameOptions, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { DEFAULT_LANG, LANGS, msg, type Lang } from '../i18n';
import { HANGMAN_WORDS } from './hangman-words';
import { randomItem } from '../random';

/** The 6th wrong letter completes the drawing and loses the hand. */
export const HANGMAN_MAX_MISSES = 6;
export const HANGMAN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
/** Time limits, in seconds. */
export const HANGMAN_LETTER_SECONDS = 20;
export const HANGMAN_WORD_SECONDS = 120;
export const HANGMAN_CHOOSE_SECONDS = 60;
export const HANGMAN_HINT_MAX = 40;
export const HANGMAN_WORD_MAX = 30;

export type HangmanMode = 'custom' | 'system';
export type HangmanTimer = 'none' | 'letter' | 'word';
export type HangmanWordCategory = keyof (typeof HANGMAN_WORDS)['it'];
export type HangmanCategory = HangmanWordCategory | 'tutte';

export const HANGMAN_CATEGORY_LABELS: Record<HangmanCategory, string> = {
  tutte: msg('Tutte'),
  animali: msg('Animali'),
  citta: msg('Città'),
  cibi: msg('Cibi'),
  sport: msg('Sport'),
  film: msg('Film e serie'),
};

const categoryChoices = Object.entries(HANGMAN_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));

/**
 * Language of the words picked by the system. The client sets it to the
 * player's language (to the host's, online); everyone sees it before the start.
 */
const LANG_OPTION: GameOption = {
  id: 'lang',
  label: msg('Lingua delle parole'),
  default: DEFAULT_LANG,
  choices: [
    { value: 'it', label: msg('Italiano') },
    { value: 'en', label: msg('Inglese') },
    { value: 'es', label: msg('Spagnolo') },
  ],
};

const TIMER_OPTION: GameOption = {
  id: 'timer',
  label: msg('Tempo'),
  default: 'none',
  // The numbers are HANGMAN_LETTER_SECONDS and HANGMAN_WORD_SECONDS (checked by the tests).
  choices: [
    { value: 'none', label: msg('Senza limiti') },
    { value: 'letter', label: msg('A tempo: 20 secondi per lettera') },
    { value: 'word', label: msg('A tempo: 2 minuti per la parola') },
  ],
};

const ENDS_OPTION: GameOption = {
  id: 'showEnds',
  label: msg('Mostra prima e ultima lettera'),
  description: msg('Altrimenti la parola parte completamente nascosta.'),
  default: false,
};

export const HANGMAN_OPTIONS: readonly GameOption[] = [
  {
    id: 'mode',
    label: msg('Modalità'),
    default: 'system',
    choices: [
      { value: 'system', label: msg('Sfida simultanea: stessa parola per tutti e due') },
      { value: 'custom', label: msg('Parola a scelta: uno la scrive, l’altro indovina') },
    ],
  },
  LANG_OPTION,
  {
    id: 'category',
    label: msg('Categoria'),
    default: 'tutte',
    choices: categoryChoices,
    shownIf: (o) => o.mode !== 'custom',
  },
  TIMER_OPTION,
  ENDS_OPTION,
];

/** Variants of a game against the computer (it always picks the word). */
export const HANGMAN_CPU_OPTIONS: readonly GameOption[] = [
  LANG_OPTION,
  { id: 'category', label: msg('Categoria'), default: 'tutte', choices: categoryChoices },
  TIMER_OPTION,
  ENDS_OPTION,
];

interface Board {
  /** Index of the guessing player. */
  player: number;
  /** Letters tried, right and wrong (A–Z). */
  guessed: string[];
  misses: number;
  /** Time limit for the next letter (ms since the epoch). */
  deadline: number | null;
}

export interface HangmanState {
  players: PlayerId[];
  mode: HangmanMode;
  category: HangmanCategory;
  /** Language of the dictionary (words picked by the system). */
  lang: Lang;
  timer: HangmanTimer;
  showEnds: boolean;
  /** Who writes the word ("custom" mode), null if the system picks it. */
  setter: number | null;
  /** Uppercase, may contain accented letters, spaces and apostrophes. Null until chosen. */
  word: string | null;
  hint: string | null;
  /** Category of a word picked by the system, revealed with the word at the end. */
  wordCategory: HangmanWordCategory | null;
  boards: Board[];
  /** Time limit to choose the word, or to guess it ("word" timer). */
  deadline: number | null;
  /** Indices of the winners when the hand is over (empty = draw). */
  winners: number[] | null;
  /** The hand ended because the time for the word ran out. */
  timedOut: boolean;
}

export type HangmanMove = { word: string; hint: string | null } | { random: true } | { letter: string };

/** Base letter (A–Z) of a character, null for spaces and punctuation. */
export function hangmanLetter(ch: string): string | null {
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  return base.length === 1 && base >= 'A' && base <= 'Z' ? base : null;
}

const lettersOf = (word: string) => [...word].map(hangmanLetter).filter((l): l is string => l !== null);

/** First and last letter of the word: revealed from the start with the help. */
export function hangmanEnds(word: string): string[] {
  const letters = lettersOf(word);
  return [...new Set([letters[0], letters[letters.length - 1]])];
}

const solved = (word: string, guessed: string[]) => lettersOf(word).every((l) => guessed.includes(l));

/** Validates a word typed by a player: its normalized form, or an error. */
export function hangmanCheckWord(
  raw: string,
  showEnds: boolean,
): { ok: true; word: string } | { ok: false; error: string } {
  const word = raw.trim().replace(/\s+/g, ' ').replace(/[’`]/g, "'").toUpperCase();
  if ([...word].some((ch) => ch !== ' ' && ch !== "'" && ch !== '-' && hangmanLetter(ch) === null)) {
    return { ok: false, error: msg('Usa solo lettere, spazi e apostrofi') };
  }
  // The number is HANGMAN_WORD_MAX (checked by the tests).
  if (word.length > HANGMAN_WORD_MAX) return { ok: false, error: msg('Al massimo 30 caratteri') };
  if (lettersOf(word).length < 3) return { ok: false, error: msg('Servono almeno 3 lettere') };
  if (showEnds && solved(word, hangmanEnds(word))) {
    return { ok: false, error: msg('Con prima e ultima lettera scoperte non resterebbe niente da indovinare') };
  }
  return { ok: true, word };
}

/** Random word from the dictionary of `lang`. */
export function hangmanPickWord(
  category: HangmanCategory,
  showEnds: boolean,
  lang: Lang = DEFAULT_LANG,
): { word: string; category: HangmanWordCategory } {
  const words: Record<HangmanWordCategory, readonly string[]> = HANGMAN_WORDS[lang];
  const cats = category === 'tutte' ? (Object.keys(words) as HangmanWordCategory[]) : [category];
  const pool = cats.flatMap((c) => words[c].map((word) => ({ word, category: c })));
  const usable = pool.filter((p) => !showEnds || !solved(p.word, hangmanEnds(p.word)));
  return randomItem(usable);
}

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** The word is set: the guessers start (with the first and last letter, if chosen). */
function startGuessing(s: HangmanState, word: string, now: number): HangmanState {
  const guessed = s.showEnds ? hangmanEnds(word) : [];
  return {
    ...s,
    word,
    boards: s.boards.map((b) => ({
      ...b,
      guessed,
      deadline: s.timer === 'letter' ? now + HANGMAN_LETTER_SECONDS * 1000 : null,
    })),
    deadline: s.timer === 'word' ? now + HANGMAN_WORD_SECONDS * 1000 : null,
  };
}

/** Who wins once a board is solved or complete. */
function settle(s: HangmanState): HangmanState {
  const word = s.word!;
  const done = s.boards.filter((b) => solved(word, b.guessed));
  if (done.length) return { ...s, winners: done.map((b) => b.player) };
  const hanged = s.boards.filter((b) => b.misses >= HANGMAN_MAX_MISSES);
  if (!hanged.length) return s;
  // Whoever is still in the game wins: the one who wrote the word, or the other guesser.
  const alive = s.setter !== null ? [s.setter] : s.boards.filter((b) => !hanged.includes(b)).map((b) => b.player);
  return { ...s, winners: alive };
}

const fail = (error: string): MoveCheck<HangmanMove> => ({ ok: false, error });

export const hangman: TurnBasedGame<HangmanState, HangmanMove> = {
  id: 'hangman',
  minPlayers: 2,
  maxPlayers: 2,
  options: HANGMAN_OPTIONS,

  setup(players, options?: GameOptions) {
    const mode = pick<HangmanMode>(options?.mode, ['custom', 'system'], 'system');
    const timer = pick<HangmanTimer>(options?.timer, ['none', 'letter', 'word'], 'none');
    const category = pick(options?.category, Object.keys(HANGMAN_CATEGORY_LABELS) as HangmanCategory[], 'tutte');
    const lang = pick<Lang>(options?.lang, LANGS, DEFAULT_LANG);
    const now = Date.now();
    const s: HangmanState = {
      players: players.slice(0, 2),
      mode,
      category,
      lang,
      timer,
      showEnds: options?.showEnds === true,
      setter: mode === 'custom' ? 0 : null,
      word: null,
      hint: null,
      wordCategory: null,
      boards: (mode === 'custom' ? [1] : [0, 1]).map((player) => ({ player, guessed: [], misses: 0, deadline: null })),
      deadline: mode === 'custom' && timer !== 'none' ? now + HANGMAN_CHOOSE_SECONDS * 1000 : null,
      winners: null,
      timedOut: false,
    };
    if (mode === 'custom') return s;
    const picked = hangmanPickWord(category, s.showEnds, lang);
    return startGuessing({ ...s, wordCategory: picked.category }, picked.word, now);
  },

  currentPlayer(s) {
    if (s.winners) return null;
    if (s.word === null) return s.players[s.setter!];
    // In the simultaneous challenge both play at the same time.
    return s.setter !== null ? s.players[s.boards[0].player] : null;
  },

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('La partita è finita'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non sei in questa partita'));
    const m = (typeof move === 'object' && move !== null ? move : {}) as Record<string, unknown>;

    if (s.word === null) {
      if (me !== s.setter) return fail(msg("Aspetta che l'avversario scelga la parola"));
      if (m.random === true) return { ok: true, move: { random: true } };
      if (typeof m.word !== 'string') return fail(msg('Mossa non valida'));
      const check = hangmanCheckWord(m.word, s.showEnds);
      if (!check.ok) return fail(check.error);
      const hint = typeof m.hint === 'string' ? m.hint.trim().slice(0, HANGMAN_HINT_MAX) : '';
      return { ok: true, move: { word: check.word, hint: hint || null } };
    }

    const board = s.boards.find((b) => b.player === me);
    if (!board) return fail(msg('La parola l’hai scelta tu: guarda come se la cava!'));
    const letter = typeof m.letter === 'string' ? hangmanLetter(m.letter) : null;
    if (!letter || m.letter !== letter) return fail(msg('Lettera non valida'));
    if (board.guessed.includes(letter)) return fail(msg('Lettera già usata'));
    return { ok: true, move: { letter } };
  },

  applyMove(s, move, player) {
    const now = Date.now();
    if ('random' in move) {
      const picked = hangmanPickWord(s.category, s.showEnds, s.lang);
      return startGuessing({ ...s, wordCategory: picked.category }, picked.word, now);
    }
    if ('word' in move) return startGuessing({ ...s, hint: move.hint }, move.word, now);

    const me = s.players.indexOf(player);
    const hit = lettersOf(s.word!).includes(move.letter);
    const boards = s.boards.map((b) =>
      b.player !== me
        ? b
        : {
            ...b,
            guessed: [...b.guessed, move.letter],
            misses: b.misses + (hit ? 0 : 1),
            deadline: b.deadline === null ? null : now + HANGMAN_LETTER_SECONDS * 1000,
          },
    );
    return settle({ ...s, boards });
  },

  result: (s) => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s, viewer) => hangmanView(s, viewer),

  deadline(s) {
    if (s.winners) return null;
    const all = [s.deadline, ...s.boards.map((b) => b.deadline)].filter((d): d is number => d !== null);
    return all.length ? Math.min(...all) : null;
  },

  expire(s, now) {
    if (s.winners) return s;
    if (s.word === null) {
      // Out of time to choose: the system picks the word.
      if (s.deadline === null || s.deadline > now) return s;
      const picked = hangmanPickWord(s.category, s.showEnds, s.lang);
      return startGuessing({ ...s, wordCategory: picked.category }, picked.word, now);
    }
    if (s.deadline !== null && s.deadline <= now) {
      // Out of time for the word: the one who wrote it wins, in the challenge nobody does.
      return { ...s, winners: s.setter !== null ? [s.setter] : [], timedOut: true };
    }
    // A letter not chosen in time counts as a mistake.
    const boards = s.boards.map((b) =>
      b.deadline !== null && b.deadline <= now
        ? { ...b, misses: b.misses + 1, deadline: now + HANGMAN_LETTER_SECONDS * 1000 }
        : b,
    );
    return settle({ ...s, boards });
  },
};

export interface HangmanBoardView {
  player: number;
  misses: number;
  /** The word with the letters found (null = still hidden), if this viewer can see it. */
  revealed: (string | null)[] | null;
  /** Letters tried, if this viewer can see them. */
  guessed: string[] | null;
  /** Letters (positions) found out of `total`. */
  found: number;
  total: number;
  /** Time left for the next letter (ms). */
  timeLeft: number | null;
}

export interface HangmanView {
  players: PlayerId[];
  /** The viewer's index, -1 for spectators. */
  me: number;
  mode: HangmanMode;
  timer: HangmanTimer;
  showEnds: boolean;
  setter: number | null;
  phase: 'choose' | 'guess' | 'over';
  /** The whole word: for whoever wrote it, and for everyone at the end. */
  word: string | null;
  hint: string | null;
  /**
   * Category of a word picked by the system: visible from the start if the
   * player chose that category themselves (no new information); if they
   * chose "Tutte" it's only revealed at the end, or it would narrow the
   * search and make guessing too easy.
   */
  category: string | null;
  boards: HangmanBoardView[];
  /** Time left to choose or to guess the word (ms). */
  timeLeft: number | null;
  winners: number[] | null;
  timedOut: boolean;
}

/**
 * What a player sees: their own board, and of the opponent's only the
 * progress (in the challenge the letters would give the word away). The
 * board of a single guesser is public. The word is revealed at the end.
 */
export function hangmanView(s: HangmanState, viewer: PlayerId | null, now = Date.now()): HangmanView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const over = s.winners !== null;
  const left = (d: number | null) => (d === null || over ? null : Math.max(0, d - now));
  const chars = s.word ? [...s.word] : [];
  return {
    players: s.players,
    me,
    mode: s.mode,
    timer: s.timer,
    showEnds: s.showEnds,
    setter: s.setter,
    phase: over ? 'over' : s.word === null ? 'choose' : 'guess',
    word: over || (me >= 0 && me === s.setter) ? s.word : null,
    hint: s.hint,
    category: (over || s.category !== 'tutte') && s.wordCategory ? HANGMAN_CATEGORY_LABELS[s.wordCategory] : null,
    boards: s.boards.map((b) => {
      const visible = s.word !== null && (over || s.setter !== null || b.player === me);
      const shown = chars.map((ch) => {
        const l = hangmanLetter(ch);
        return l === null || b.guessed.includes(l) ? ch : null;
      });
      const letters = chars.filter((ch) => hangmanLetter(ch) !== null);
      return {
        player: b.player,
        misses: b.misses,
        revealed: visible ? shown : null,
        guessed: visible ? b.guessed : null,
        found: letters.filter((ch) => b.guessed.includes(hangmanLetter(ch)!)).length,
        total: letters.length,
        timeLeft: left(b.deadline),
      };
    }),
    timeLeft: left(s.deadline),
    winners: s.winners,
    timedOut: s.timedOut,
  };
}
