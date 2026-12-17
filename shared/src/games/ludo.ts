import { msg } from '../i18n';
import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { randomInt } from '../random';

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

export type LudoEvent = 'nessuna-mossa' | 'tre-sei' | 'mangiata' | 'arrivata' | 'uscita';

export interface LudoState {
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
}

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
  if (s.dice === null || s.winner !== null) return [];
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

const nextTurn = (s: LudoState): Pick<LudoState, 'turn' | 'dice' | 'sixes'> => ({
  turn: (s.turn + 1) % s.players.length,
  dice: null,
  sixes: 0,
});

export const ludo: TurnBasedGame<LudoState, LudoMove> = {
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

  currentPlayer: (s) => (s.winner !== null ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    if (typeof move !== 'object' || move === null) return fail(msg('Mossa non valida'));
    const m = move as { type?: unknown; token?: unknown };
    if (m.type === 'roll') {
      if (s.dice !== null) return fail(msg('Devi prima muovere una pedina'));
      return { ok: true, move: { type: 'roll' } };
    }
    if (m.type === 'move') {
      if (s.dice === null) return fail(msg('Prima tira il dado'));
      const token = m.token;
      if (typeof token !== 'number' || !Number.isInteger(token) || token < 0 || token >= LUDO_TOKENS) {
        return fail(msg('Pedina non valida'));
      }
      if (!ludoLegalTokens(s).includes(token)) return fail(msg('Questa pedina non può muoversi'));
      return { ok: true, move: { type: 'move', token } };
    }
    return fail(msg('Mossa non valida'));
  },

  applyMove(s, move) {
    if (move.type === 'roll') {
      const value = 1 + randomInt(6);
      const sixes = value === 6 ? s.sixes + 1 : 0;
      const rolled = { ...s, dice: value, sixes, rolls: s.rolls + 1 };
      const last = (event: LudoEvent | null) => ({ player: s.turn, value, event });
      // Three 6s in a row: the turn passes.
      if (sixes === 3) return { ...rolled, ...nextTurn(s), last: last('tre-sei') };
      if (ludoLegalTokens(rolled).length === 0) {
        // No moves: with a 6 roll again, otherwise the turn passes.
        const after = value === 6 ? { dice: null } : nextTurn(s);
        return { ...rolled, ...after, last: last('nessuna-mossa') };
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
      eaten.length > 0 ? 'mangiata' : to === LUDO_HOME ? 'arrivata' : from === LUDO_BASE ? 'uscita' : null;
    const won = tokens[me].every((p) => p === LUDO_HOME);
    const base = { ...s, tokens, last: { player: me, value: dice, event } };
    if (won) return { ...base, dice: null, winner: me };
    // A 6 rolls again.
    if (dice === 6) return { ...base, dice: null };
    return { ...base, ...nextTurn(s) };
  },

  result(s): GameResult | null {
    return s.winner === null ? null : { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,
};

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
