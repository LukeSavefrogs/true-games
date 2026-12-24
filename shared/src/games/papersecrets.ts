import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { DEFAULT_LANG, isLang, msg } from '../i18n';
import { randomItem, shuffle } from '../random';
import { PAPERSECRETS_FILLERS } from './papersecrets-fillers';

/*
 * Paper Secrets (the folded paper game, "Consequences"): each player
 * starts a sheet, writes an answer to the first question and folds it, then
 * the sheets move on by one seat and everyone answers the next question
 * without seeing the earlier ones. After the last question the host unfolds
 * the sheets for everyone, a story at a time in random order. Each round starts new sheets.
 * Nobody wins: see NO_WINNER_GAMES in ../registry.ts.
 */

/** The questions of a sheet, in order. */
export const PAPERSECRETS_STEPS = ['him', 'her', 'where', 'when', 'what', 'heSays', 'sheSays', 'end'] as const;
export type PaperSecretsStep = (typeof PAPERSECRETS_STEPS)[number];

/** Time to answer a question, in seconds. */
export const PAPERSECRETS_STEP_SECONDS = 60;
/** Extra time, not shown, for an answer sent just as the time ends. */
export const PAPERSECRETS_GRACE_MS = 4_000;
/** With no step for this long (e.g. the host is away), the reveal moves on by itself. */
export const PAPERSECRETS_REVEAL_IDLE_MS = 3 * 60_000;
export const PAPERSECRETS_TEXT_MAX = 80;

export const PAPERSECRETS_OPTIONS: readonly GameOption[] = [
  {
    id: 'rounds',
    label: msg('Round'),
    description: msg('In ogni round ognuno inizia un foglio nuovo.'),
    default: '1',
    choices: [
      { value: '1', label: msg('1 round') },
      { value: '2', label: msg('2 round') },
      { value: '3', label: msg('3 round') },
    ],
  },
  {
    // The client sets it to the host's language.
    id: 'lang',
    label: msg('Lingua delle risposte automatiche'),
    description: msg('Il gioco risponde da solo per chi finisce il tempo.'),
    default: DEFAULT_LANG,
    choices: [
      { value: 'it', label: msg('Italiano') },
      { value: 'en', label: msg('Inglese') },
      { value: 'es', label: msg('Spagnolo') },
    ],
  },
];

/** An answer on a sheet; `auto` when the game wrote it because the time ran out. */
export interface PaperSecretsLine {
  author: number;
  text: string;
  auto?: boolean;
}

export interface PaperSecretsState {
  /** When the game started: tells a game from the next one in the same room. */
  id: number;
  players: PlayerId[];
  /** Index of the player who unfolds the sheets. */
  host: number;
  lang: string;
  rounds: number;
  round: number;
  /** Question being answered. */
  step: number;
  phase: 'play' | 'reveal' | 'over';
  /** `sheets[r][s][q]`: answer `q` of the sheet started by player `s` in round `r`, null until sent. Shuffled for the reveal. */
  sheets: (PaperSecretsLine | null)[][][];
  /** Sheet of the current round on everyone's screen during the reveal. */
  shown: number;
  /** Whether the host shows everyone who wrote what. */
  names: boolean;
  /** End of the question, or of an idle reveal (ms since the epoch). */
  deadline: number;
}

export type PaperSecretsMove =
  /** `round` and `step` (or `shown`) refuse what arrives once that question (or sheet) is over. */
  | { round: number; step: number; text: string }
  | { nav: 'next' | 'prev'; round: number; shown: number }
  /** The host shows or hides who wrote what, for everyone. */
  | { names: boolean };

/** The sheet `player` writes on at `step`: each question it moves on by one seat. */
export const paperSecretsSheet = (player: number, step: number, players: number) => (player + step) % players;

/** An answer as it is saved: single spaces, no control characters, '' if there is nothing left. */
export const paperSecretsCleanText = (raw: string) =>
  raw
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .trim()
    .slice(0, PAPERSECRETS_TEXT_MAX)
    .trim();

const isReady = (s: PaperSecretsState, player: number) =>
  s.sheets[s.round][paperSecretsSheet(player, s.step, s.players.length)][s.step] !== null;

function withLine(s: PaperSecretsState, player: number, line: PaperSecretsLine): PaperSecretsState {
  const sheet = paperSecretsSheet(player, s.step, s.players.length);
  return {
    ...s,
    sheets: s.sheets.map((round, r) =>
      r !== s.round
        ? round
        : round.map((lines, i) => (i !== sheet ? lines : lines.map((l, q) => (q === s.step ? line : l)))),
    ),
  };
}

const newRound = (players: number) =>
  Array.from({ length: players }, () => Array.from({ length: PAPERSECRETS_STEPS.length }, () => null));

/**
 * Every answer is in: on to the next question, or to the reveal. There the sheets are
 * shuffled, or their place would tell who started them (and so who wrote each line).
 */
function advance(s: PaperSecretsState, now: number): PaperSecretsState {
  if (s.step + 1 < PAPERSECRETS_STEPS.length)
    return { ...s, step: s.step + 1, deadline: now + PAPERSECRETS_STEP_SECONDS * 1000 };
  const sheets = s.sheets.map((round, r) => (r === s.round ? shuffle(round) : round));
  return { ...s, phase: 'reveal', sheets, shown: 0, deadline: now + PAPERSECRETS_REVEAL_IDLE_MS };
}

function navigate(s: PaperSecretsState, nav: 'next' | 'prev', now: number): PaperSecretsState {
  if (nav === 'prev') return { ...s, shown: s.shown - 1, deadline: now + PAPERSECRETS_REVEAL_IDLE_MS };
  if (s.shown + 1 < s.players.length) return { ...s, shown: s.shown + 1, deadline: now + PAPERSECRETS_REVEAL_IDLE_MS };
  if (s.round + 1 >= s.rounds) return { ...s, phase: 'over' };
  return {
    ...s,
    round: s.round + 1,
    step: 0,
    phase: 'play',
    sheets: [...s.sheets, newRound(s.players.length)],
    shown: 0,
    deadline: now + PAPERSECRETS_STEP_SECONDS * 1000,
  };
}

const fail = (error: string): MoveCheck<PaperSecretsMove> => ({ ok: false, error });

export const papersecrets: TurnBasedGame<PaperSecretsState, PaperSecretsMove> = {
  id: 'papersecrets',
  minPlayers: 2,
  maxPlayers: 10,
  options: PAPERSECRETS_OPTIONS,

  setup(players, options?: GameOptions, host?: PlayerId) {
    const now = Date.now();
    const rounds = Number(options?.rounds);
    return {
      id: now,
      players,
      host: Math.max(0, host === undefined ? 0 : players.indexOf(host)),
      lang: isLang(options?.lang) ? options.lang : DEFAULT_LANG,
      rounds: rounds >= 1 && rounds <= 3 ? rounds : 1,
      round: 0,
      step: 0,
      phase: 'play',
      sheets: [newRound(players.length)],
      shown: 0,
      names: false,
      deadline: now + PAPERSECRETS_STEP_SECONDS * 1000,
    };
  },

  // Everyone writes at the same time.
  currentPlayer: () => null,

  checkMove(s, raw, player) {
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non sei in questa partita'));
    if (s.phase === 'over') return fail(msg('La partita è finita'));
    const move = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
    if (s.phase === 'reveal') {
      if (typeof move.names === 'boolean')
        return me === s.host ? { ok: true, move: { names: move.names } } : fail(msg("Solo l'host può mostrare i nomi"));
      if (move.nav !== 'next' && move.nav !== 'prev') return fail(msg('Mossa non valida'));
      if (me !== s.host) return fail(msg("Solo l'host può aprire i foglietti"));
      // A double click, or a click as the reveal moves on by itself, must not skip a story.
      if (move.round !== s.round || move.shown !== s.shown) return fail(msg('Mossa non valida'));
      if (move.nav === 'prev' && s.shown === 0) return fail(msg('Mossa non valida'));
      return { ok: true, move: { nav: move.nav, round: s.round, shown: s.shown } };
    }
    if (move.round !== s.round || move.step !== s.step) return fail(msg('Il tempo per questa domanda è finito'));
    if (isReady(s, me)) return fail(msg('Hai già inviato'));
    const text = typeof move.text === 'string' ? paperSecretsCleanText(move.text) : '';
    return text
      ? { ok: true, move: { round: s.round, step: s.step, text } }
      : fail(msg('Scrivi qualcosa prima di inviare'));
  },

  applyMove(s, move, player) {
    const now = Date.now();
    if ('names' in move) return { ...s, names: move.names, deadline: now + PAPERSECRETS_REVEAL_IDLE_MS };
    if ('nav' in move) return navigate(s, move.nav, now);
    const author = s.players.indexOf(player);
    const next = withLine(s, author, { author, text: move.text });
    return s.players.every((_, i) => isReady(next, i)) ? advance(next, now) : next;
  },

  result: (s): GameResult | null => (s.phase === 'over' ? { winners: [] } : null),

  participants: (s) => s.players,

  playerView: (s, viewer) => paperSecretsView(s, viewer),

  deadline: (s) => (s.phase === 'over' ? null : s.phase === 'play' ? s.deadline + PAPERSECRETS_GRACE_MS : s.deadline),

  expire(s, now) {
    const at = papersecrets.deadline!(s);
    if (at === null || at > now) return s;
    if (s.phase === 'reveal') return navigate(s, 'next', now);
    // Whoever sent nothing gets an answer of the game, so the story goes on.
    const fillers = PAPERSECRETS_FILLERS[isLang(s.lang) ? s.lang : DEFAULT_LANG][s.step];
    let next = s;
    s.players.forEach((_, author) => {
      if (!isReady(s, author)) next = withLine(next, author, { author, text: randomItem(fillers), auto: true });
    });
    return advance(next, now);
  },
};

/** An answer as it is shown: without its author unless the host shows the names. */
export type PaperSecretsViewLine = Omit<PaperSecretsLine, 'author'> & { author?: number };

export interface PaperSecretsView {
  id: number;
  players: PlayerId[];
  /** The viewer's index, -1 for spectators. */
  me: number;
  host: number;
  rounds: number;
  round: number;
  step: number;
  phase: PaperSecretsState['phase'];
  /** Who has already answered this question. */
  ready: boolean[];
  /** Time left for this question (ms), null outside it. */
  timeLeft: number | null;
  /** The sheet being unfolded for everyone, and its place in the reveal of the round. */
  shown: { sheet: number; lines: PaperSecretsViewLine[] } | null;
  /** Whether the host shows who wrote what. */
  names: boolean;
  /** Every sheet of every round, once the game is over. */
  sheets: PaperSecretsViewLine[][][] | null;
}

/** What a player sees: no answer at all until the sheets are unfolded. */
export function paperSecretsView(s: PaperSecretsState, viewer: PlayerId | null, now = Date.now()): PaperSecretsView {
  const playing = s.phase === 'play';
  const show = (lines: (PaperSecretsLine | null)[]): PaperSecretsViewLine[] =>
    (lines as PaperSecretsLine[]).map(({ author, ...line }) => (s.names ? { ...line, author } : line));
  return {
    id: s.id,
    players: s.players,
    me: viewer === null ? -1 : s.players.indexOf(viewer),
    host: s.host,
    rounds: s.rounds,
    round: s.round,
    step: s.step,
    phase: s.phase,
    ready: s.players.map((_, i) => playing && isReady(s, i)),
    timeLeft: playing ? Math.max(0, s.deadline - now) : null,
    shown: s.phase === 'reveal' ? { sheet: s.shown, lines: show(s.sheets[s.round][s.shown]) } : null,
    names: s.names,
    sheets: s.phase === 'over' ? s.sheets.map((round) => round.map(show)) : null,
  };
}
