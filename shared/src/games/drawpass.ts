import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { DEFAULT_LANG, isLang, msg, type Lang } from '../i18n';
import { TURN_POINTS } from '../points';
import { shuffle } from '../random';
import { DRAWPASS_PHRASES } from './drawpass-phrases';
import { readStrokes, type DrawPassPicture, type DrawPassStroke } from './drawpass-strokes';
import {
  isDrawPassNav,
  isSketch,
  SKETCH_OPTIONS,
  sketchGuess,
  sketchView,
  type DrawPassNav,
  type SketchMove,
  type SketchState,
  type SketchStream,
  type SketchView,
} from './drawpass-guess';
import { sketchWords } from './drawpass-words';

export * from './drawpass-guess';
export * from './drawpass-strokes';

/*
 * DrawPass has three modes: the classic one and Macaron, below, and Sketch &
 * Guess (./drawpass-guess.ts). `drawpass`, at the end, plays the one chosen.
 *
 * Classic ("telefono senza fili"): everyone writes a sentence (or the game
 * gives one out), then the albums go round the table, and each player draws
 * the sentence or guesses the drawing they receive. At the end the host shows
 * the albums to everyone.
 * With two players an album would come back to whoever knows its sentence:
 * there each drawing starts from a new sentence of the game, and is guessed once.
 * Macaron: the same albums, but each starts from a word of the game and holds
 * only drawings, each copied from memory from the one before; the last player guesses the word.
 * Nobody wins: see NO_WINNER_GAMES in ../registry.ts.
 */

/** Time limits, in seconds. */
export const DRAWPASS_WRITE_SECONDS = 45;
export const DRAWPASS_DRAW_SECONDS = 120;
export const DRAWPASS_GUESS_SECONDS = 30;
/** Macaron: how long the drawing to copy is seen, before it disappears. */
export const MACARON_LOOK_SECONDS = 10;
/** The last seconds of a drawing, when the screen warns that time is running out. */
export const DRAWPASS_WARNING_SECONDS = 20;
/** Extra time, not shown, for what the clients send by themselves when the time ends. */
export const DRAWPASS_GRACE_MS = 4_000;
/** With no step for this long (e.g. the host is away), the final reveal ends by itself. */
export const DRAWPASS_REVEAL_IDLE_MS = 3 * 60_000;

export const DRAWPASS_TEXT_MAX = 120;

export type DrawPassKind = 'text' | 'drawing';

/**
 * One step of an album; null content if its author ran out of time with
 * nothing to send. The sentences of the game have no author.
 */
export type DrawPassEntry =
  | { kind: 'text'; author: number | null; text: string | null }
  | { kind: 'drawing'; author: number; strokes: DrawPassStroke[] | null };

/** Macaron with two players would have no copies: only a drawing and its guess. */
export const MACARON_MIN_PLAYERS = 3;

const macaronMode = (values?: GameOptions) => values?.mode === 'macaron';
const classicMode = (values: GameOptions) => values.mode !== 'guess' && !macaronMode(values);

export const DRAWPASS_OPTIONS: readonly GameOption[] = [
  {
    id: 'mode',
    label: msg('Mode'),
    default: 'classic',
    choices: [
      {
        value: 'classic',
        label: msg('Classic mode'),
        tagline: msg('The drawing chain'),
        steps: [
          { icon: 'write', text: msg('Everyone writes a secret sentence, and whoever receives it draws it.') },
          {
            icon: 'draw',
            text: msg('The next player tries to guess the drawing, and the one after draws what they understood.'),
          },
          { icon: 'reveal', text: msg('At the end, the funny chain of drawings and sentences is revealed!') },
        ],
      },
      {
        value: 'guess',
        label: 'Sketch & Guess',
        tagline: msg('A race to guess first'),
        steps: [
          { icon: 'draw', text: msg('In turn, a player picks 1 word out of 3 and draws it.') },
          {
            icon: 'guess',
            text: msg('Everyone else watches the drawing live and tries to guess it in the chat.'),
          },
          {
            icon: 'win',
            text: msg('The faster you guess, or the more people guess your drawing, the more points you get!'),
          },
        ],
      },
      {
        value: 'macaron',
        label: 'Macaron',
        tagline: msg('Copy the drawing… and guess at the end!'),
        steps: [
          { icon: 'draw', text: msg('Everyone starts by drawing the word they get.') },
          {
            icon: 'copy',
            text: msg('Each turn you look at the drawing you receive for 10 seconds, then copy it from memory.'),
          },
          { icon: 'guess', text: msg('Only in the last turn, you guess the word from the last drawing of the chain.') },
        ],
      },
    ],
  },
  {
    id: 'phrases',
    label: msg('Sentences to draw'),
    default: 'players',
    choices: [
      { value: 'players', label: msg('Written by the players') },
      { value: 'game', label: msg('Made up by the game') },
    ],
    shownIf: (values, players) => classicMode(values) && players !== undefined && players > 2,
  },
  {
    // The client sets it to the host's language.
    id: 'lang',
    label: msg('Language'),
    default: DEFAULT_LANG,
    choices: [
      { value: 'it', label: msg('Italian') },
      { value: 'en', label: msg('English') },
      { value: 'es', label: msg('Spanish') },
    ],
    shownIf: (values, players) =>
      !classicMode(values) || players === 2 || (players !== undefined && players > 2 && values.phrases === 'game'),
  },
  {
    id: 'turns',
    label: msg('Number of turns'),
    description: msg('Take turns drawing and guessing, each time with a new sentence from the game.'),
    default: '4',
    choices: [
      { value: '4', label: msg('4 turns') },
      { value: '6', label: msg('6 turns') },
    ],
    shownIf: (values, players) => classicMode(values) && players === 2,
  },
  ...SKETCH_OPTIONS,
];

export interface DrawPassState {
  /** Missing in the classic mode. */
  mode?: 'macaron';
  /** When the game started: tells a game from the next one in the same room. */
  id: number;
  players: PlayerId[];
  /** Index of the player who leads the final reveal. */
  host: number;
  /** Steps of each album, with the sentences of the game. */
  turns: number;
  /** Step being played. */
  turn: number;
  phase: 'play' | 'reveal' | 'over';
  /** Macaron: everyone is looking at the drawing they will copy, and nobody draws yet. */
  looking?: boolean;
  /** `albums[a][t]`: step `t` of the album started by player `a`, null until it's sent. */
  albums: (DrawPassEntry | null)[][];
  /** Step on screen during the reveal. */
  shown: { album: number; step: number };
  /** End of the turn as players see it, or of an idle reveal (ms since the epoch). */
  deadline: number;
}

export type DrawPassMove =
  /** `turn` refuses what arrives once its turn is over. */
  { turn: number; text: string } | { turn: number; strokes: DrawPassStroke[] } | { nav: DrawPassNav };

/** Steps of a round between two players: the game's sentence, its drawing, the guess. */
const DUEL_ROUND = 3;

export const drawPassKind = (turn: number, players: number): DrawPassKind =>
  (players === 2 ? turn % DUEL_ROUND : turn % 2) === 1 ? 'drawing' : 'text';

/** The album `player` works on at `turn`: each turn they move on by one seat. */
export const drawPassAlbum = (player: number, turn: number, players: number) =>
  (player + (players === 2 ? turn % DUEL_ROUND : turn)) % players;

export function drawPassSeconds(turn: number, players: number): number {
  if (turn === 0) return DRAWPASS_WRITE_SECONDS;
  return drawPassKind(turn, players) === 'drawing' ? DRAWPASS_DRAW_SECONDS : DRAWPASS_GUESS_SECONDS;
}

/** What is done at `turn` of the game: Macaron has only drawings between the word and its guess. */
const kindAt = (s: Pick<DrawPassState, 'mode' | 'turns' | 'players'>, turn: number): DrawPassKind =>
  s.mode === 'macaron'
    ? turn === 0 || turn === s.turns - 1
      ? 'text'
      : 'drawing'
    : drawPassKind(turn, s.players.length);

const secondsAt = (s: DrawPassState, turn: number) =>
  s.mode === 'macaron'
    ? kindAt(s, turn) === 'drawing'
      ? DRAWPASS_DRAW_SECONDS
      : DRAWPASS_GUESS_SECONDS
    : drawPassSeconds(turn, s.players.length);

/** A sentence as it is saved: single spaces, no control characters, '' if there is nothing left. */
export const drawPassCleanText = (raw: string) =>
  raw
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim()
    .slice(0, DRAWPASS_TEXT_MAX)
    .trim();

/** Sentences of the game are in the albums from the start: nobody plays those steps. */
const isGiven = (s: DrawPassState, turn: number) =>
  s.albums[0][turn]?.kind === 'text' && s.albums[0][turn].author === null;

const isReady = (s: DrawPassState, player: number) =>
  s.albums[drawPassAlbum(player, s.turn, s.players.length)][s.turn] !== null;

function withEntry(s: DrawPassState, player: number, entry: DrawPassEntry): DrawPassState {
  const album = drawPassAlbum(player, s.turn, s.players.length);
  return {
    ...s,
    albums: s.albums.map((steps, a) => (a === album ? steps.map((e, t) => (t === s.turn ? entry : e)) : steps)),
  };
}

/** Every step of the turn is in: on to the next turn, or to the reveal. */
function advance(s: DrawPassState, now: number): DrawPassState {
  let turn = s.turn + 1;
  if (turn < s.turns && isGiven(s, turn)) turn++;
  if (turn < s.turns) {
    const next = { ...s, turn };
    // With no drawing yet to copy there is nothing to look at.
    const looking = s.players.some((_, i) => isCopy(next, i));
    return { ...next, looking, deadline: now + (looking ? MACARON_LOOK_SECONDS : secondsAt(s, turn)) * 1000 };
  }
  return { ...s, phase: 'reveal', shown: { album: 0, step: 0 }, deadline: now + DRAWPASS_REVEAL_IDLE_MS };
}

function navigate(s: DrawPassState, nav: DrawPassNav, now: number): DrawPassState {
  if (nav === 'skip') return { ...s, phase: 'over' };
  const at = s.shown.album * s.turns + s.shown.step + (nav === 'next' ? 1 : -1);
  if (at >= s.players.length * s.turns) return { ...s, phase: 'over' };
  return {
    ...s,
    shown: { album: Math.floor(at / s.turns), step: at % s.turns },
    deadline: now + DRAWPASS_REVEAL_IDLE_MS,
  };
}

const fail = (error: string): MoveCheck<DrawPassMove> => ({ ok: false, error });

/** Easy enough to be drawn, copied and still guessed. */
const macaronWords = (lang: Lang) => [...sketchWords(lang, 'easy'), ...sketchWords(lang, 'medium')];

/** The classic mode, and Macaron. */
export const drawpassClassic = {
  setup(players: PlayerId[], options?: GameOptions, host?: PlayerId): DrawPassState {
    const now = Date.now();
    const n = players.length;
    const duel = n === 2;
    const macaron = macaronMode(options);
    const given = macaron || duel || options?.phrases === 'game';
    // With the game's sentences the albums have a step more, so everyone still plays once on each.
    const turns = duel && !macaron ? (options?.turns === '6' ? 3 : 2) * DUEL_ROUND : given ? n + 1 : n;
    const turn = given ? 1 : 0;
    const lang = isLang(options?.lang) ? options.lang : DEFAULT_LANG;
    const phrases = shuffle(macaron ? macaronWords(lang) : DRAWPASS_PHRASES[lang]);
    const step = (t: number): DrawPassEntry | null =>
      given && (duel && !macaron ? t % DUEL_ROUND === 0 : t === 0)
        ? { kind: 'text', author: null, text: phrases.pop()! }
        : null;
    return {
      ...(macaron && { mode: 'macaron' as const }),
      id: now,
      players,
      host: Math.max(0, host === undefined ? 0 : players.indexOf(host)),
      turns,
      turn,
      phase: 'play',
      albums: players.map(() => Array.from({ length: turns }, (_, t) => step(t))),
      shown: { album: 0, step: 0 },
      deadline: now + drawPassSeconds(turn, n) * 1000,
    };
  },

  checkMove(s: DrawPassState, raw: unknown, player: PlayerId): MoveCheck<DrawPassMove> {
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg("You're not in this game"));
    if (s.phase === 'over') return fail(msg('The game is over'));
    const move = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
    if (s.phase === 'reveal') {
      if (!isDrawPassNav(move.nav)) return fail(msg('Invalid move'));
      if (me !== s.host) return fail(msg('Only the host can turn the pages of the albums'));
      if (move.nav === 'prev' && s.shown.album === 0 && s.shown.step === 0) return fail(msg('Invalid move'));
      return { ok: true, move: { nav: move.nav } };
    }
    if (move.turn !== s.turn) return fail(msg('The time for this turn is over'));
    if (isReady(s, me)) return fail(msg("You've already sent it"));
    if (s.looking) return fail(msg('Look at the drawing first'));
    if (kindAt(s, s.turn) === 'text') {
      const text = typeof move.text === 'string' ? drawPassCleanText(move.text) : '';
      return text ? { ok: true, move: { turn: s.turn, text } } : fail(msg('Write something before sending'));
    }
    const strokes = readStrokes(move.strokes);
    return strokes ? { ok: true, move: { turn: s.turn, strokes } } : fail(msg('Invalid drawing'));
  },

  applyMove(s: DrawPassState, move: DrawPassMove, player: PlayerId): DrawPassState {
    const now = Date.now();
    if ('nav' in move) return navigate(s, move.nav, now);
    const author = s.players.indexOf(player);
    const next = withEntry(
      s,
      author,
      'text' in move ? { kind: 'text', author, text: move.text } : { kind: 'drawing', author, strokes: move.strokes },
    );
    return s.players.every((_, i) => isReady(next, i)) ? advance(next, now) : next;
  },

  result: (s: DrawPassState): GameResult | null => (s.phase === 'over' ? { winners: [] } : null),

  deadline: (s: DrawPassState) =>
    s.phase === 'over' ? null : s.phase === 'play' && !s.looking ? s.deadline + DRAWPASS_GRACE_MS : s.deadline,

  expire(s: DrawPassState, now: number): DrawPassState {
    const at = drawpassClassic.deadline(s);
    if (at === null || at > now) return s;
    if (s.phase === 'reveal') return { ...s, phase: 'over' };
    if (s.looking) return { ...s, looking: false, deadline: now + secondsAt(s, s.turn) * 1000 };
    // Whoever sent nothing leaves an empty step: the album goes on without it.
    let next = s;
    s.players.forEach((_, author) => {
      if (isReady(s, author)) return;
      const empty: DrawPassEntry =
        kindAt(s, s.turn) === 'text'
          ? { kind: 'text', author, text: null }
          : { kind: 'drawing', author, strokes: null };
      next = withEntry(next, author, empty);
    });
    return advance(next, now);
  },
};

export const drawpass: TurnBasedGame<DrawPassState | SketchState, DrawPassMove | SketchMove> = {
  id: 'drawpass',
  minPlayers: 2,
  maxPlayers: 10,
  options: DRAWPASS_OPTIONS,

  checkPlayers: (count, options) =>
    macaronMode(options) && count < MACARON_MIN_PLAYERS ? msg('Macaron needs at least 3 players') : null,

  setup: (players, options, host) =>
    options?.mode === 'guess'
      ? sketchGuess.setup(players, options, host)
      : drawpassClassic.setup(players, options, host),

  // Everyone plays at the same time.
  currentPlayer: () => null,

  checkMove: (s, move, player) =>
    isSketch(s) ? sketchGuess.checkMove(s, move, player) : drawpassClassic.checkMove(s, move, player),

  // `checkMove` gave a move of the mode being played.
  applyMove: (s, move, player) =>
    isSketch(s)
      ? sketchGuess.applyMove(s, move as SketchMove, player)
      : drawpassClassic.applyMove(s, move as DrawPassMove, player),

  result: (s) => (isSketch(s) ? sketchGuess.result(s) : drawpassClassic.result(s)),

  hasWinner: (options) => options.mode === 'guess',

  points: (s) => (!isSketch(s) && s.mode === 'macaron' ? TURN_POINTS * playedTurns(s).length : null),

  participants: (s) => s.players,

  // All played: whoever leaves the final show doesn't take the ranking and the drawings from the others.
  isOut: (s) => s.phase === 'reveal',

  playerView: (s, viewer) => (isSketch(s) ? sketchView(s, viewer) : drawPassView(s, viewer)),

  stream: (before, after, move) =>
    isSketch(before) && isSketch(after) ? sketchGuess.stream(before, after, move as SketchMove) : undefined,

  follow: (view, change) =>
    isSketch(view as DrawPassView | SketchView) ? sketchGuess.follow(view as SketchView, change as SketchStream) : view,

  deadline: (s) => (isSketch(s) ? sketchGuess.deadline(s) : drawpassClassic.deadline(s)),

  expire: (s, now) => (isSketch(s) ? sketchGuess.expire(s, now) : drawpassClassic.expire(s, now)),
};

export interface DrawPassView {
  /** Missing in the classic mode. */
  mode?: 'macaron';
  id: number;
  players: PlayerId[];
  /** The viewer's index, -1 for spectators. */
  me: number;
  host: number;
  /** Steps of each album, and the one being played. */
  turns: number;
  turn: number;
  /** What to do in this turn. */
  kind: DrawPassKind;
  /** The turn as players count it, without the sentences of the game. */
  count: { now: number; total: number };
  phase: DrawPassState['phase'];
  /** Who has already sent their step of this turn. */
  ready: boolean[];
  /** Macaron: the drawing to copy is on the screen, and disappears when `timeLeft` ends. */
  looking: boolean;
  /**
   * The step the viewer has to draw, look at or guess: null in the first turn, for
   * spectators, and while copying a drawing from memory.
   */
  task: DrawPassEntry | null;
  /** Time left in this turn (ms), null once the turns are over. */
  timeLeft: number | null;
  /** The step on everyone's screen during the reveal. */
  shown: { album: number; step: number; entry: DrawPassEntry } | null;
  /** Every album, once the game is over. */
  albums: DrawPassEntry[][] | null;
}

/** The drawings of the albums, each with the sentence before it (in Macaron, the word they all come from). */
export const drawPassPictures = (albums: readonly DrawPassEntry[][], macaron = false): DrawPassPicture[] =>
  albums.flatMap((steps) => {
    let copy = 0;
    return steps.flatMap((entry, i) => {
      if (entry.kind !== 'drawing' || !entry.strokes) return [];
      const before = steps
        .slice(0, i)
        .reverse()
        .find((e) => e.kind === 'text');
      const picture = { author: entry.author, text: before?.text ?? null, strokes: entry.strokes };
      return [macaron ? { ...picture, copy: copy++ } : picture];
    });
  });

/** The turns that are played: not the sentences of the game. */
const playedTurns = (s: DrawPassState) => s.albums[0].map((_, t) => t).filter((t) => !isGiven(s, t));

/** What `player` works from. In Macaron, if the one before drew nothing, the last thing drawn (or the word). */
function taskOf(s: DrawPassState, player: number): DrawPassEntry | null {
  const steps = s.albums[drawPassAlbum(player, s.turn, s.players.length)];
  if (s.mode !== 'macaron') return s.turn > 0 ? steps[s.turn - 1] : null;
  const drawn = steps
    .slice(0, s.turn)
    .reverse()
    .find((e) => e?.kind === 'drawing' && e.strokes);
  // The word is never for who has to guess it.
  return drawn ?? (kindAt(s, s.turn) === 'drawing' ? steps[0] : null);
}

/** Whether `player` copies a drawing in this turn, and not the word because nobody drew anything. */
const isCopy = (s: DrawPassState, player: number) =>
  s.mode === 'macaron' && kindAt(s, s.turn) === 'drawing' && taskOf(s, player)?.kind === 'drawing';

/** What a player sees: only the step before theirs, until the albums are shown to everyone. */
export function drawPassView(s: DrawPassState, viewer: PlayerId | null, now = Date.now()): DrawPassView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  const playing = s.phase === 'play';
  const { album, step } = s.shown;
  const played = playedTurns(s);
  return {
    ...(s.mode && { mode: s.mode }),
    id: s.id,
    players: s.players,
    me,
    host: s.host,
    turns: s.turns,
    turn: s.turn,
    kind: kindAt(s, s.turn),
    count: { now: played.indexOf(s.turn) + 1, total: played.length },
    phase: s.phase,
    ready: s.players.map((_, i) => playing && isReady(s, i)),
    looking: playing && !!s.looking,
    // Once hidden, the drawing to copy isn't sent any more: a reload doesn't bring it back.
    task: playing && me >= 0 && (s.looking || !isCopy(s, me)) ? taskOf(s, me) : null,
    timeLeft: playing ? Math.max(0, s.deadline - now) : null,
    shown: s.phase === 'reveal' ? { album, step, entry: s.albums[album][step]! } : null,
    albums: s.phase === 'over' ? (s.albums as DrawPassEntry[][]) : null,
  };
}
