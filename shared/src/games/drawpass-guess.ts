import leven from 'leven';
import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { DEFAULT_LANG, isLang, msg, type Lang } from '../i18n';
import { shuffle } from '../random';
import { DRAWPASS_MAX_POINTS, DRAWPASS_MAX_STROKES, readPoints, readStrokes, thin } from './drawpass-strokes';
import type { DrawPassStroke } from './drawpass-strokes';
import { SKETCH_LEVELS, sketchWords, type SketchLevel } from './drawpass-words';

export type { SketchLevel };

/*
 * Sketch & Guess, the real-time mode of DrawPass: in turn, a player draws one
 * of three words while the others watch the drawing being made and write what
 * they think it is. The faster they guess, the more points; whoever draws
 * earns points for each player who guessed.
 */

/** Time limits, in seconds. */
export const SKETCH_CHOOSE_SECONDS = 15;
export const SKETCH_RECAP_SECONDS = 7;
/** Points of a right answer, from the first moment to the last. */
export const SKETCH_GUESS_MAX = 100;
export const SKETCH_GUESS_MIN = 20;
/** Points of whoever draws, if everyone guesses. */
export const SKETCH_DRAW_MAX = 100;
export const SKETCH_TEXT_MAX = 40;
/** How much of the time has passed when each letter is given: one for short words, two for the others. */
const HINTS_AT = { short: [0.6], long: [0.5, 0.75] };
const SHORT_WORD = 4;
/** Only the last messages of a turn are kept. */
const CHAT_MAX = 60;

/** Words written by the host: how many, and how long. */
export const SKETCH_WORDS_MAX = 100;
export const SKETCH_WORD_MAX = 30;
const WORD_MIN = 2;

/** A word without accents, capitals, spaces and punctuation, to compare it. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

/** The host's words, from a text where they are separated by commas or new lines. */
export function sketchCustomWords(raw: string): string[] {
  const words = new Map<string, string>();
  for (const part of raw.split(/[,;\n]/)) {
    const word = part
      .replace(/[\p{Cc}\s]+/gu, ' ')
      .trim()
      .slice(0, SKETCH_WORD_MAX)
      .trim();
    const key = plain(word);
    if (key.length >= WORD_MIN && !words.has(key)) words.set(key, word);
  }
  return [...words.values()].slice(0, SKETCH_WORDS_MAX);
}

const guessing = (values: GameOptions) => values.mode === 'guess';

/** The options of this mode only. */
export const SKETCH_OPTIONS: readonly GameOption[] = [
  {
    id: 'rounds',
    label: msg('Numero di giri'),
    description: msg('In ogni giro disegnano tutti, una volta a testa.'),
    default: '3',
    choices: ['2', '3', '4', '5'].map((value) => ({ value, label: value })),
    shownIf: guessing,
  },
  {
    id: 'seconds',
    label: msg('Tempo per turno'),
    default: '80',
    choices: ['60', '80', '100'].map((value) => ({ value, label: `${value} s` })),
    shownIf: guessing,
  },
  {
    id: 'words',
    label: msg('Parole personalizzate'),
    description: msg('Separate da virgole. Si aggiungono a quelle del gioco, e gli altri non le vedono.'),
    default: '',
    text: {
      max: SKETCH_WORDS_MAX * (SKETCH_WORD_MAX + 2),
      clean: (raw) => sketchCustomWords(raw).join(', '),
      redact: (text) => String(sketchCustomWords(text).length),
    },
    shownIf: guessing,
  },
];

export interface SketchChoice {
  word: string;
  /** Null for the host's words. */
  level: SketchLevel | null;
}

/** `close` is almost right: only who can't be helped by it sees it. `right` never says the word. */
export type SketchMessage =
  { id: number; player: number; kind: 'wrong' | 'close'; text: string } | { id: number; player: number; kind: 'right' };

export interface SketchState {
  mode: 'guess';
  /** When the game started: tells a game from the next one in the same room. */
  id: number;
  players: PlayerId[];
  rounds: number;
  /** Time to draw and guess. */
  seconds: number;
  /** The words to choose from in each turn of the game. */
  choices: SketchChoice[][];
  turn: number;
  phase: 'choose' | 'draw' | 'recap' | 'over';
  word: string | null;
  strokes: DrawPassStroke[];
  /** Counts the changes of the drawing, also from one turn to the next. */
  rev: number;
  /** Letters given so far, and those still to give, as positions in the word. */
  shown: number[];
  hints: { at: number; letter: number }[];
  scores: number[];
  /** Points of this turn; null for who hasn't guessed. */
  gained: (number | null)[];
  chat: SketchMessage[];
  /** Counts the messages of the game. */
  messages: number;
  /** End of the phase (ms since the epoch). */
  deadline: number;
}

/**
 * A change of the drawing: keeps the first `keep` strokes, makes the last of
 * them longer with the points of `more`, then adds `add`.
 */
export interface SketchChange {
  keep: number;
  more: number[];
  add: DrawPassStroke[];
}

export type SketchMove =
  | { turn: number; pick: number }
  /** `rev` is the drawing it changes. */
  | ({ turn: number; rev: number } & SketchChange)
  | { turn: number; guess: string }
  /** Arrived once its turn was over: nobody's fault, and nothing to do. */
  | { late: true };

/** What `stream` sends: the change, and the drawing it gives. */
export type SketchStream = SketchChange & { rev: number };

export const isSketch = <T extends { mode: 'guess' }>(s: T | object): s is T => 'mode' in s && s.mode === 'guess';

export const sketchDrawer = (s: { turn: number; players: readonly unknown[] }) => s.turn % s.players.length;

export const sketchApply = (strokes: DrawPassStroke[], { keep, more, add }: SketchChange): DrawPassStroke[] => {
  const kept = strokes.slice(0, keep);
  if (more.length > 0) kept[keep - 1] = { ...kept[keep - 1], p: [...kept[keep - 1].p, ...more] };
  return [...kept, ...add];
};

/** The change that makes `to` from `from`, null if they are the same. */
export function sketchDiff(from: readonly DrawPassStroke[], to: readonly DrawPassStroke[]): SketchChange | null {
  const starts = (a: DrawPassStroke, b: DrawPassStroke) =>
    a.c === b.c && a.w === b.w && a.p.length <= b.p.length && a.p.every((v, i) => v === b.p[i]);
  let keep = 0;
  while (from[keep] && to[keep] && from[keep].p.length === to[keep].p.length && starts(from[keep], to[keep])) keep++;
  if (keep === from.length && keep === to.length) return null;
  if (from[keep] && to[keep] && starts(from[keep], to[keep]))
    return { keep: keep + 1, more: to[keep].p.slice(from[keep].p.length), add: to.slice(keep + 1) };
  return { keep, more: [], add: to.slice(keep) };
}

/** Distance between the points sent while drawing. */
const LIVE_GAP = 4;

/**
 * A drawing as it is sent while it's made, up to the size allowed. While the
 * last stroke is `open` its points only grow, so each change is small.
 */
export function sketchPack(
  strokes: readonly { c: number; w: number; points: readonly { x: number; y: number }[] }[],
  open: boolean,
): DrawPassStroke[] {
  const packed: DrawPassStroke[] = [];
  let left = DRAWPASS_MAX_POINTS;
  const list = strokes.filter((s) => s.points.length > 0).slice(0, DRAWPASS_MAX_STROKES);
  for (const [i, { c, w, points }] of list.entries()) {
    const p = thin(points, LIVE_GAP, !(open && i === list.length - 1)).slice(0, left * 2);
    if (p.length === 0) break;
    left -= p.length / 2;
    packed.push({ c, w, p });
  }
  return packed;
}

const ARTICLE = /^(?:il|lo|la|i|gli|le|un|uno|una|the|a|an|el|los|las|unos|unas)\s+|^(?:l|un)['’]\s*/i;

/** How `guess` compares to the word: `close` also when the word is inside a longer answer. */
export function sketchCompare(guess: string, word: string): 'right' | 'close' | 'wrong' {
  const answer = plain(word);
  const tries = [guess, guess.trim().replace(ARTICLE, '')].map(plain);
  if (tries.includes(answer)) return 'right';
  if (answer.length < 3) return 'wrong';
  if (` ${words(guess)} `.includes(` ${words(word)} `)) return 'close';
  const far = answer.length < 8 ? 1 : 2;
  return tries.some((g) => leven(g, answer, { maxDistance: far + 1 }) <= far) ? 'close' : 'wrong';
}

/** The words of a text, one space apart. */
const words = (text: string) =>
  text
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .map(plain)
    .filter(Boolean)
    .join(' ');

/** Three words for each turn, never the same twice: one per level, with the host's words in place of some. */
function deal(turns: number, lang: Lang, custom: string[]): SketchChoice[][] {
  const taken = new Set(custom.map(plain));
  const piles = Object.fromEntries(
    SKETCH_LEVELS.map((level) => [level, shuffle(sketchWords(lang, level).filter((w) => !taken.has(plain(w))))]),
  ) as Record<SketchLevel, string[]>;
  const own = shuffle(custom).slice(0, turns * SKETCH_LEVELS.length);
  return Array.from({ length: turns }, (_, turn) => {
    // Spread over the turns, so everyone gets some.
    const mine: SketchChoice[] = own.filter((_, i) => i % turns === turn).map((word) => ({ word, level: null }));
    const levels = new Set(shuffle([...SKETCH_LEVELS]).slice(mine.length));
    const given = SKETCH_LEVELS.filter((l) => levels.has(l) && piles[l].length > 0);
    return [...given.map((level) => ({ word: piles[level].pop()!, level })), ...mine];
  });
}

const isLetter = (ch: string) => /[\p{L}\p{N}]/u.test(ch);

function startTurn(s: SketchState, turn: number, now: number): SketchState {
  return {
    ...s,
    turn,
    phase: 'choose',
    word: null,
    strokes: [],
    rev: s.rev + 1,
    shown: [],
    hints: [],
    gained: s.players.map(() => null),
    chat: [],
    deadline: now + SKETCH_CHOOSE_SECONDS * 1000,
  };
}

function startDrawing(s: SketchState, pick: number, now: number): SketchState {
  const { word } = s.choices[s.turn][pick];
  const letters = shuffle([...word].flatMap((ch, i) => (isLetter(ch) ? [i] : [])));
  const times = letters.length <= SHORT_WORD ? HINTS_AT.short : HINTS_AT.long;
  return {
    ...s,
    phase: 'draw',
    word,
    // Never the whole word.
    hints: times
      .slice(0, letters.length - 1)
      .map((part, i) => ({ at: now + part * s.seconds * 1000, letter: letters[i] })),
    deadline: now + s.seconds * 1000,
  };
}

/** The time is over, or everyone guessed: the word is shown, and who drew gets their points. */
function endTurn(s: SketchState, now: number): SketchState {
  const drawer = sketchDrawer(s);
  const guessed = s.gained.filter((g) => g !== null).length;
  const gained = s.gained.map((g, i) =>
    i === drawer ? Math.round((SKETCH_DRAW_MAX * guessed) / (s.players.length - 1)) : g,
  );
  return {
    ...s,
    phase: 'recap',
    gained,
    scores: s.scores.map((n, i) => n + (gained[i] ?? 0)),
    hints: [],
    deadline: now + SKETCH_RECAP_SECONDS * 1000,
  };
}

const fail = (error: string): MoveCheck<SketchMove> => ({ ok: false, error });
const isIndex = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

/** Checks a change of the drawing from outside: null if it isn't a valid one. */
function readChange(strokes: DrawPassStroke[], raw: Record<string, unknown>): SketchChange | null {
  const { keep } = raw;
  if (!isIndex(keep) || keep > strokes.length) return null;
  const add = Array.isArray(raw.add) && raw.add.length === 0 ? [] : readStrokes(raw.add);
  const more = Array.isArray(raw.more) && raw.more.length === 0 ? [] : readPoints(raw.more);
  if (!add || !more || (more.length > 0 && keep === 0)) return null;
  const next = sketchApply(strokes, { keep, more, add });
  if (next.length > DRAWPASS_MAX_STROKES) return null;
  if (next.reduce((n, s) => n + s.p.length / 2, 0) > DRAWPASS_MAX_POINTS) return null;
  return { keep, more, add };
}

export const sketchGuess = {
  setup(players: PlayerId[], options: GameOptions = {}): SketchState {
    const now = Date.now();
    const pick = (id: string, fallback: number) => Number(options[id]) || fallback;
    const rounds = pick('rounds', 3);
    const lang = isLang(options.lang) ? options.lang : DEFAULT_LANG;
    const blank: SketchState = {
      mode: 'guess',
      id: now,
      players,
      rounds,
      seconds: pick('seconds', 80),
      choices: deal(rounds * players.length, lang, sketchCustomWords(String(options.words ?? ''))),
      turn: 0,
      phase: 'choose',
      word: null,
      strokes: [],
      rev: 0,
      shown: [],
      hints: [],
      scores: players.map(() => 0),
      gained: [],
      chat: [],
      messages: 0,
      deadline: 0,
    };
    return startTurn(blank, 0, now);
  },

  checkMove(s: SketchState, raw: unknown, player: PlayerId): MoveCheck<SketchMove> {
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non sei in questa partita'));
    if (s.phase === 'over') return fail(msg('La partita è finita'));
    const move = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
    const { turn } = move;
    if (!isIndex(turn) || turn > s.turn) return fail(msg('Mossa non valida'));
    const drawing = me === sketchDrawer(s);
    const late: MoveCheck<SketchMove> = { ok: true, move: { late: true } };
    if ('pick' in move) {
      if (turn < s.turn) return late;
      if (!drawing) return fail(msg('Non tocca a te disegnare'));
      if (s.phase !== 'choose') return late;
      const { pick } = move;
      return isIndex(pick) && pick < s.choices[turn].length
        ? { ok: true, move: { turn, pick } }
        : fail(msg('Mossa non valida'));
    }
    if ('guess' in move) {
      if (turn < s.turn || s.phase === 'recap') return late;
      if (drawing) return fail(msg('Chi disegna non può scrivere in chat'));
      if (s.phase !== 'draw') return fail(msg('Aspetta che inizi il disegno'));
      if (s.gained[me] !== null) return fail(msg('Hai già indovinato'));
      const guess = typeof move.guess === 'string' ? cleanGuess(move.guess) : '';
      return guess ? { ok: true, move: { turn, guess } } : fail(msg('Scrivi qualcosa prima di inviare'));
    }
    if (turn < s.turn) return late;
    if (!drawing) return fail(msg('Non tocca a te disegnare'));
    if (s.phase !== 'draw' || move.rev !== s.rev) return late;
    const change = readChange(s.strokes, move);
    return change ? { ok: true, move: { turn, rev: s.rev, ...change } } : fail(msg('Disegno non valido'));
  },

  applyMove(s: SketchState, move: SketchMove, player: PlayerId): SketchState {
    if ('late' in move) return s;
    const now = Date.now();
    if ('pick' in move) return startDrawing(s, move.pick, now);
    if ('keep' in move) return { ...s, strokes: sketchApply(s.strokes, move), rev: s.rev + 1 };
    const me = s.players.indexOf(player);
    const kind = sketchCompare(move.guess, s.word!);
    const message: SketchMessage =
      kind === 'right' ? { id: s.messages, player: me, kind } : { id: s.messages, player: me, kind, text: move.guess };
    const next = { ...s, chat: [...s.chat, message].slice(-CHAT_MAX), messages: s.messages + 1 };
    if (kind !== 'right') return next;
    const left = Math.min(1, Math.max(0, (s.deadline - now) / (s.seconds * 1000)));
    const points = Math.round(SKETCH_GUESS_MIN + (SKETCH_GUESS_MAX - SKETCH_GUESS_MIN) * left);
    const gained = s.gained.map((g, i) => (i === me ? points : g));
    const drawer = sketchDrawer(s);
    const all = gained.every((g, i) => i === drawer || g !== null);
    return all ? endTurn({ ...next, gained }, now) : { ...next, gained };
  },

  result(s: SketchState): GameResult | null {
    if (s.phase !== 'over') return null;
    const best = Math.max(...s.scores);
    const winners = s.players.filter((_, i) => s.scores[i] === best);
    return { winners: winners.length === s.players.length ? [] : winners };
  },

  deadline: (s: SketchState) => (s.phase === 'over' ? null : Math.min(s.deadline, ...s.hints.map((h) => h.at))),

  expire(s: SketchState, now: number): SketchState {
    if (s.phase === 'over') return s;
    if (now < s.deadline) {
      const due = s.hints.filter((h) => h.at <= now);
      if (due.length === 0) return s;
      return { ...s, shown: [...s.shown, ...due.map((h) => h.letter)], hints: s.hints.filter((h) => h.at > now) };
    }
    if (s.phase === 'choose') return startDrawing(s, Math.floor(Math.random() * s.choices[s.turn].length), now);
    if (s.phase === 'draw') return endTurn(s, now);
    return s.turn + 1 < s.choices.length ? startTurn(s, s.turn + 1, now) : { ...s, phase: 'over' };
  },

  stream(before: SketchState, after: SketchState, move: SketchMove): SketchStream | null | undefined {
    if (before === after) return null;
    if (!('keep' in move)) return undefined;
    return { keep: move.keep, more: move.more, add: move.add, rev: after.rev };
  },

  follow(view: SketchView, change: SketchStream): SketchView {
    // Already in the room that arrived meanwhile.
    if (change.rev !== view.rev + 1) return view;
    return { ...view, strokes: sketchApply(view.strokes, change), rev: change.rev };
  },
} satisfies Partial<TurnBasedGame<SketchState, SketchMove>>;

const cleanGuess = (raw: string) =>
  raw
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim()
    .slice(0, SKETCH_TEXT_MAX)
    .trim();

export interface SketchView {
  mode: 'guess';
  id: number;
  players: PlayerId[];
  /** The viewer's index, -1 for spectators. */
  me: number;
  drawer: number;
  turn: number;
  round: number;
  rounds: number;
  phase: SketchState['phase'];
  /** The words to choose from, for who is about to draw. */
  choices: SketchChoice[] | null;
  /** The word, for who draws, who guessed it, and everyone once the turn is over. */
  word: string | null;
  /** The word for the others: null for each letter still hidden. */
  mask: (string | null)[] | null;
  strokes: DrawPassStroke[];
  rev: number;
  scores: number[];
  gained: (number | null)[];
  chat: SketchMessage[];
  /** Time left in this phase (ms): a new object each time the room is sent, and the same while only the drawing changes. */
  time: { left: number };
}

/** What a player sees: never the word, or an answer close to it, while they can still guess. */
export function sketchView(s: SketchState, viewer: PlayerId | null, now = Date.now()): SketchView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const drawer = sketchDrawer(s);
  const ended = s.phase === 'recap' || s.phase === 'over';
  const knows = ended || me === drawer || (me >= 0 && s.gained[me] !== null);
  return {
    mode: 'guess',
    id: s.id,
    players: s.players,
    me,
    drawer,
    turn: s.turn,
    round: Math.floor(s.turn / s.players.length) + 1,
    rounds: s.rounds,
    phase: s.phase,
    choices: s.phase === 'choose' && me === drawer ? s.choices[s.turn] : null,
    word: knows ? s.word : null,
    mask: s.word === null ? null : [...s.word].map((ch, i) => (!isLetter(ch) || s.shown.includes(i) ? ch : null)),
    strokes: s.strokes,
    rev: s.rev,
    scores: s.scores,
    gained: s.gained,
    chat: knows ? s.chat : s.chat.filter((m) => m.kind !== 'close' || m.player === me),
    time: { left: Math.max(0, s.deadline - now) },
  };
}

/** The final ranking: who shares a score shares the place. */
export const sketchRanking = (scores: readonly number[]): { player: number; score: number; place: number }[] =>
  scores
    .map((score, player) => ({ player, score, place: 1 + scores.filter((n) => n > score).length }))
    .sort((a, b) => a.place - b.place);
