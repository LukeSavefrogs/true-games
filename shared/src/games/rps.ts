import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

export type RpsSign = 'rock' | 'paper' | 'scissors' | 'lizard' | 'spock';

export const RPS_CLASSIC: readonly RpsSign[] = ['rock', 'paper', 'scissors'];
export const RPS_EXTENDED: readonly RpsSign[] = ['rock', 'paper', 'scissors', 'lizard', 'spock'];

/** What each sign beats, and how (the verb shown in the rules and on the reveal). */
export const RPS_BEATS: Record<RpsSign, Partial<Record<RpsSign, string>>> = {
  scissors: { paper: msg('taglia'), lizard: msg('decapita') },
  paper: { rock: msg('avvolge'), spock: msg('smentisce') },
  rock: { lizard: msg('schiaccia'), scissors: msg('rompe') },
  lizard: { spock: msg('avvelena'), paper: msg('mangia') },
  spock: { scissors: msg('rompe'), rock: msg('vaporizza') },
};

/** Time to choose a sign, in seconds, with the "timed" option. */
export const RPS_TIMER_SECONDS = 10;
/**
 * How long the clients show the reveal ("Sasso... Carta... Forbice!"): the
 * time for the next round starts after it.
 */
export const RPS_REVEAL_MS = 2400;

export type RpsLength = '3' | '5' | '7';
export type RpsStreak = '2' | '3';

export const RPS_OPTIONS: readonly GameOption[] = [
  {
    id: 'lizardSpock',
    label: msg('Lucertola & Spock'),
    description: msg('5 simboli invece di 3: meno pareggi e più strategia.'),
    default: false,
  },
  {
    id: 'streak',
    label: msg('Vittorie consecutive'),
    description: msg('Vince chi vince più round di fila: una sconfitta azzera la serie.'),
    default: false,
  },
  {
    id: 'length',
    label: msg('Lunghezza della partita'),
    default: '5',
    choices: [
      { value: '3', label: msg('Rapida: al meglio di 3 round') },
      { value: '5', label: msg('Classica: al meglio di 5 round') },
      { value: '7', label: msg('Sfida lunga: al meglio di 7 round') },
    ],
    shownIf: (o) => o.streak !== true,
  },
  {
    id: 'streakLength',
    label: msg('Round di fila per vincere'),
    default: '2',
    choices: [
      { value: '2', label: msg('2 round di fila') },
      { value: '3', label: msg('3 round di fila') },
    ],
    shownIf: (o) => o.streak === true,
  },
  {
    id: 'noRepeat',
    label: msg('Divieto di ripetizione'),
    description: msg('Non puoi giocare lo stesso simbolo per due round di fila.'),
    default: false,
  },
  {
    id: 'timer',
    label: msg('Tempo'),
    default: 'none',
    // The number is RPS_TIMER_SECONDS (checked by the tests).
    choices: [
      { value: 'none', label: msg('Senza limiti') },
      { value: 'timed', label: msg('A tempo: 10 secondi per scegliere') },
    ],
  },
];

export interface RpsRound {
  signs: [RpsSign, RpsSign];
  /** Index of the round's winner, null on a draw (the round is played again). */
  winner: number | null;
}

export interface RpsState {
  players: PlayerId[];
  signs: readonly RpsSign[];
  /** Rounds to win, or rounds in a row with `streak`. */
  target: number;
  streak: boolean;
  noRepeat: boolean;
  timed: boolean;
  /** Secret choices of the round being played. */
  picks: [RpsSign | null, RpsSign | null];
  /** Rounds won, and the current series of rounds won in a row. */
  wins: [number, number];
  series: [number, number];
  /** Every round played, draws included. */
  history: RpsRound[];
  /** Time limit to choose (ms since the epoch), null without the timer. */
  deadline: number | null;
  winner: number | null;
}

export interface RpsMove {
  sign: RpsSign;
}

/** 1 if `a` beats `b`, -1 if it loses, 0 on a draw. */
export function rpsCompare(a: RpsSign, b: RpsSign): 1 | -1 | 0 {
  if (a === b) return 0;
  return RPS_BEATS[a][b] ? 1 : -1;
}

/** Signs `player` may play this round. */
export function rpsAllowed(s: Pick<RpsState, 'signs' | 'noRepeat' | 'history'>, player: number): RpsSign[] {
  const last = s.noRepeat ? s.history[s.history.length - 1]?.signs[player] : undefined;
  return s.signs.filter((x) => x !== last);
}

const randomOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** Computer choice: at random among the allowed signs (the best you can do). */
export function rpsCpuMove(s: RpsState, player: number): RpsSign {
  return randomOf(rpsAllowed(s, player));
}

const nextDeadline = (s: RpsState, now: number) => (s.timed ? now + RPS_REVEAL_MS + RPS_TIMER_SECONDS * 1000 : null);

/** Both have chosen: the round is revealed and scored. */
function resolve(s: RpsState, now: number): RpsState {
  const [a, b] = s.picks as [RpsSign, RpsSign];
  const cmp = rpsCompare(a, b);
  const winner = cmp === 0 ? null : cmp > 0 ? 0 : 1;
  const wins = s.wins.slice() as [number, number];
  let series = s.series.slice() as [number, number];
  if (winner !== null) {
    wins[winner]++;
    series = winner === 0 ? [series[0] + 1, 0] : [0, series[1] + 1];
  }
  const score = s.streak ? series : wins;
  const over = winner !== null && score[winner] >= s.target;
  const next: RpsState = {
    ...s,
    picks: [null, null],
    wins,
    series,
    history: [...s.history, { signs: [a, b], winner }],
    winner: over ? winner : null,
  };
  return { ...next, deadline: over ? null : nextDeadline(next, now) };
}

const fail = (error: string): MoveCheck<RpsMove> => ({ ok: false, error });

export const rps: TurnBasedGame<RpsState, RpsMove> = {
  id: 'rps',
  minPlayers: 2,
  maxPlayers: 2,
  options: RPS_OPTIONS,

  setup(players, options?: GameOptions) {
    const streak = options?.streak === true;
    const length = Number(options?.length);
    const streakLength = Number(options?.streakLength);
    const s: RpsState = {
      players: players.slice(0, 2),
      signs: options?.lizardSpock === true ? RPS_EXTENDED : RPS_CLASSIC,
      target: streak
        ? [2, 3].includes(streakLength)
          ? streakLength
          : 2
        : [3, 5, 7].includes(length)
          ? (length + 1) / 2
          : 3,
      streak,
      noRepeat: options?.noRepeat === true,
      timed: options?.timer === 'timed',
      picks: [null, null],
      wins: [0, 0],
      series: [0, 0],
      history: [],
      deadline: null,
      winner: null,
    };
    // The first round has no reveal to wait for.
    return { ...s, deadline: s.timed ? Date.now() + RPS_TIMER_SECONDS * 1000 : null };
  },

  // Both choose at the same time.
  currentPlayer: () => null,

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('La partita è finita'));
    const me = s.players.indexOf(player);
    if (me < 0) return fail(msg('Non sei in questa partita'));
    if (s.picks[me] !== null) return fail(msg('Hai già scelto'));
    const sign = typeof move === 'object' && move !== null ? (move as { sign?: unknown }).sign : undefined;
    if (!s.signs.includes(sign as RpsSign)) return fail(msg('Mossa non valida'));
    if (!rpsAllowed(s, me).includes(sign as RpsSign)) return fail(msg('Non puoi ripetere il simbolo del round prima'));
    return { ok: true, move: { sign: sign as RpsSign } };
  },

  applyMove(s, { sign }, player) {
    const me = s.players.indexOf(player);
    const picks = s.picks.slice() as RpsState['picks'];
    picks[me] = sign;
    const next = { ...s, picks };
    return picks.every((p) => p !== null) ? resolve(next, Date.now()) : next;
  },

  result: (s): GameResult | null => (s.winner === null ? null : { winners: [s.players[s.winner]] }),

  participants: (s) => s.players,

  playerView: (s, viewer) => rpsView(s, viewer),

  deadline: (s) => (s.winner === null ? s.deadline : null),

  expire(s, now) {
    if (s.winner !== null || s.deadline === null || s.deadline > now) return s;
    // Out of time: a random sign for whoever hasn't chosen yet.
    const picks = s.picks.map((p, i) => p ?? randomOf(rpsAllowed(s, i))) as RpsState['picks'];
    return resolve({ ...s, picks }, now);
  },
};

export interface RpsView {
  players: PlayerId[];
  /** The viewer's index, -1 for spectators. */
  me: number;
  signs: readonly RpsSign[];
  target: number;
  streak: boolean;
  noRepeat: boolean;
  timed: boolean;
  /** Who has already chosen this round (the sign stays secret). */
  ready: [boolean, boolean];
  /** The viewer's own choice this round. */
  mine: RpsSign | null;
  /** Signs the viewer may play this round. */
  allowed: RpsSign[];
  wins: [number, number];
  series: [number, number];
  history: RpsRound[];
  /** Time left to choose (ms). */
  timeLeft: number | null;
  winner: number | null;
}

/** What a player sees: the opponent's choice stays hidden until both have chosen. */
export function rpsView(s: RpsState, viewer: PlayerId | null, now = Date.now()): RpsView {
  const me = viewer === null ? -1 : s.players.indexOf(viewer);
  return {
    players: s.players,
    me,
    signs: s.signs,
    target: s.target,
    streak: s.streak,
    noRepeat: s.noRepeat,
    timed: s.timed,
    ready: [s.picks[0] !== null, s.picks[1] !== null],
    mine: me >= 0 ? s.picks[me] : null,
    allowed: me >= 0 ? rpsAllowed(s, me) : [],
    wins: s.wins,
    series: s.series,
    history: s.history,
    timeLeft: s.deadline === null || s.winner !== null ? null : Math.max(0, s.deadline - now),
    winner: s.winner,
  };
}
