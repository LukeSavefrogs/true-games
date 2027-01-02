import { msg } from '../i18n';
import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { randomInt } from '../random';
import { withEarlyEnd, type EarlyEndMove, type EarlyEndState } from './earlyEnd';

/**
 * Progress of a token:
 *  -1      in the base
 *  0..50   on the shared track (0 = start square of its own color)
 *  51..55  in the home column
 *  56      home
 */
export const LUDO_BASE = -1;
export const LUDO_LAST_TRACK = 50;
export const LUDO_HOME = 56;
export const LUDO_TRACK_LEN = 52;
export const LUDO_TOKENS = 4;

export type LudoEvent = 'no-move' | 'three-sixes' | 'capture' | 'home' | 'exit';

export interface LudoState extends EarlyEndState {
  players: PlayerId[];
  /** Color (0..3, clockwise) of each player. */
  colors: number[];
  /** tokens[player][token] = progress */
  tokens: number[][];
  turn: number;
  /** Die value still to be used; null = must roll. */
  dice: number | null;
  /** Consecutive 6s in the current turn. */
  sixes: number;
  /** Last action, to show it in the UI. */
  last: { player: number; value: number; event: LudoEvent | null } | null;
  /** Number of rolls made: changes on every roll, used to animate the die. */
  rolls: number;
  winner: number | null;
  /** Who resigned: their tokens are back in the base. */
  out?: boolean[];
  /** The players agreed to a draw. */
  draw?: boolean;
}

export const ludoOver = (s: LudoState) => s.winner !== null || !!s.draw;

const stillIn = (s: LudoState) => s.players.filter((_, i) => !s.out?.[i]);

export type LudoMove = { type: 'roll' } | { type: 'move'; token: number };

/** Colors used based on the number of players (2 players: opposite colors). */
const COLOR_SETS: Record<number, number[]> = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

/** Absolute square on the shared track (0..51) for a token on the track. */
export const ludoSquare = (color: number, progress: number) => (color * 13 + progress) % LUDO_TRACK_LEN;

/** Start squares are safe. */
export const ludoIsSafe = (square: number) => square % 13 === 0;

const onTrack = (p: number) => p >= 0 && p <= LUDO_LAST_TRACK;

/** Tokens the current player can move with the current die. */
export function ludoLegalTokens(s: LudoState): number[] {
  if (s.dice === null || ludoOver(s)) return [];
  const dice = s.dice;
  return s.tokens[s.turn].flatMap((p, i) => {
    if (p === LUDO_BASE) return dice === 6 ? [i] : [];
    if (p === LUDO_HOME) return [];
    return p + dice <= LUDO_HOME ? [i] : [];
  });
}

/** Where the token would end up (progress), without applying the move. */
const target = (p: number, dice: number) => (p === LUDO_BASE ? 0 : p + dice);

/** Opponent tokens that would be captured by landing on `progress`. */
function victims(s: LudoState, player: number, progress: number): [number, number][] {
  if (!onTrack(progress)) return [];
  const sq = ludoSquare(s.colors[player], progress);
  if (ludoIsSafe(sq)) return [];
  const out: [number, number][] = [];
  s.tokens.forEach((toks, pl) => {
    if (pl === player) return;
    toks.forEach((p, t) => {
      if (onTrack(p) && ludoSquare(s.colors[pl], p) === sq) out.push([pl, t]);
    });
  });
  return out;
}

const fail = (error: string): MoveCheck<LudoMove> => ({ ok: false, error });

function nextTurn(s: LudoState): Pick<LudoState, 'turn' | 'dice' | 'sixes'> {
  let { turn } = s;
  do turn = (turn + 1) % s.players.length;
  while (s.out?.[turn]);
  return { turn, dice: null, sixes: 0 };
}

const rules: TurnBasedGame<LudoState, LudoMove> = {
  id: 'ludo',
  minPlayers: 2,
  maxPlayers: 4,

  setup: (players) => {
    const list = players.slice(0, 4);
    return {
      players: list,
      colors: COLOR_SETS[list.length] ?? COLOR_SETS[4].slice(0, list.length),
      tokens: list.map(() => Array<number>(LUDO_TOKENS).fill(LUDO_BASE)),
      turn: 0,
      dice: null,
      sixes: 0,
      last: null,
      rolls: 0,
      winner: null,
    };
  },

  currentPlayer: (s) => (ludoOver(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (ludoOver(s)) return fail(msg('The game is over'));
    if (s.players[s.turn] !== player) return fail(msg("It's not your turn"));
    if (typeof move !== 'object' || move === null) return fail(msg('Invalid move'));
    const m = move as { type?: unknown; token?: unknown };
    if (m.type === 'roll') {
      if (s.dice !== null) return fail(msg('Move a token first'));
      return { ok: true, move: { type: 'roll' } };
    }
    if (m.type === 'move') {
      if (s.dice === null) return fail(msg('Roll the die first'));
      const token = m.token;
      if (typeof token !== 'number' || !Number.isInteger(token) || token < 0 || token >= LUDO_TOKENS) {
        return fail(msg('Invalid token'));
      }
      if (!ludoLegalTokens(s).includes(token)) return fail(msg("This token can't move"));
      return { ok: true, move: { type: 'move', token } };
    }
    return fail(msg('Invalid move'));
  },

  applyMove(s, move) {
    if (move.type === 'roll') {
      const value = 1 + randomInt(6);
      const sixes = value === 6 ? s.sixes + 1 : 0;
      const rolled = { ...s, dice: value, sixes, rolls: s.rolls + 1 };
      const last = (event: LudoEvent | null) => ({ player: s.turn, value, event });
      // Three 6s in a row: the turn passes.
      if (sixes === 3) return { ...rolled, ...nextTurn(s), last: last('three-sixes') };
      if (ludoLegalTokens(rolled).length === 0) {
        // No moves: with a 6 roll again, otherwise the turn passes.
        const after = value === 6 ? { dice: null } : nextTurn(s);
        return { ...rolled, ...after, last: last('no-move') };
      }
      return { ...rolled, last: last(null) };
    }

    const dice = s.dice!;
    const me = s.turn;
    const from = s.tokens[me][move.token];
    const to = target(from, dice);
    const eaten = victims(s, me, to);
    const tokens = s.tokens.map((toks) => toks.slice());
    tokens[me][move.token] = to;
    for (const [pl, t] of eaten) tokens[pl][t] = LUDO_BASE;

    const event: LudoEvent | null =
      eaten.length > 0 ? 'capture' : to === LUDO_HOME ? 'home' : from === LUDO_BASE ? 'exit' : null;
    const won = tokens[me].every((p) => p === LUDO_HOME);
    const base = { ...s, tokens, last: { player: me, value: dice, event } };
    if (won) return { ...base, dice: null, winner: me };
    // A 6 rolls again.
    if (dice === 6) return { ...base, dice: null };
    return { ...base, ...nextTurn(s) };
  },

  result(s): GameResult | null {
    if (s.draw) return { winners: [], losers: s.players.filter((_, i) => s.out?.[i]) };
    return s.winner === null ? null : { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,

  isOut: (s, player) => !!s.out?.[s.players.indexOf(player)],
};

/** The tokens of `player` leave the board; the last one left wins. */
function resign(s: LudoState, player: PlayerId): LudoState {
  const me = s.players.indexOf(player);
  const next: LudoState = {
    ...s,
    out: s.players.map((_, i) => i === me || !!s.out?.[i]),
    tokens: s.tokens.map((toks, i) => (i === me ? toks.map(() => LUDO_BASE) : toks)),
  };
  const left = stillIn(next);
  if (left.length === 1) return { ...next, dice: null, winner: s.players.indexOf(left[0]) };
  return s.turn === me ? { ...next, ...nextTurn(next) } : next;
}

export const ludo: TurnBasedGame<LudoState, LudoMove | EarlyEndMove> = withEarlyEnd(rules, {
  active: stillIn,
  resign,
  draw: (s) => ({ ...s, dice: null, draw: true }),
  resignEnds: (s) => stillIn(s).length <= 2,
});

/**
 * Computer move: rolls if it must, otherwise picks the token preferring to
 * capture, reach home, leave the base and get to safety.
 */
export function ludoCpuMove(s: LudoState): LudoMove {
  if (s.dice === null) return { type: 'roll' };
  const dice = s.dice;
  const me = s.turn;
  const legal = ludoLegalTokens(s);

  const threatened = (progress: number) => {
    if (!onTrack(progress)) return false;
    const sq = ludoSquare(s.colors[me], progress);
    if (ludoIsSafe(sq)) return false;
    return s.tokens.some(
      (toks, pl) =>
        pl !== me &&
        toks.some((p) => {
          if (!onTrack(p)) return false;
          const dist = (sq - ludoSquare(s.colors[pl], p) + LUDO_TRACK_LEN) % LUDO_TRACK_LEN;
          return dist >= 1 && dist <= 6 && p + dist <= LUDO_LAST_TRACK;
        }),
    );
  };

  const scored = legal.map((t) => {
    const from = s.tokens[me][t];
    const to = target(from, dice);
    let score = Math.random(); // tie-breaker
    score += victims(s, me, to).length * 100;
    if (to === LUDO_HOME) score += 80;
    if (from === LUDO_BASE) score += 60;
    if (onTrack(from) && to > LUDO_LAST_TRACK) score += 40;
    if (threatened(from) && !threatened(to)) score += 25;
    if (threatened(to)) score -= 30;
    score += to / 10;
    return { t, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return { type: 'move', token: scored[0].t };
}
