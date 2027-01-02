import { msg } from '../i18n';
import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { randomInt } from '../random';
import { withEarlyEnd, type EarlyEndMove, type EarlyEndState } from './earlyEnd';

/** Last square: who lands on it with the exact roll wins. 0 is the start. */
export const GOOSE_GOAL = 63;
/** Most turns spent in the Well when nobody comes to free you. */
export const GOOSE_WELL_TURNS = 3;

export type GooseJumpKind = 'bridge' | 'ladder' | 'forward' | 'back' | 'maze' | 'skeleton';

/** What a special square does to who stops on it. */
export type GooseSquare =
  | { kind: 'goose' }
  | { kind: GooseJumpKind; to: number }
  | { kind: 'inn' | 'prison'; turns: number }
  | { kind: 'well' };

export type GooseKind = GooseSquare['kind'];

/**
 * Special squares of the board. Ladders work both ways: up from their foot,
 * down from their top. Every other jump lands on a plain square, so effects
 * never chain except through the geese.
 */
export const GOOSE_SQUARES: Readonly<Record<number, GooseSquare>> = {
  4: { kind: 'ladder', to: 30 },
  5: { kind: 'goose' },
  6: { kind: 'bridge', to: 12 },
  9: { kind: 'goose' },
  13: { kind: 'ladder', to: 37 },
  14: { kind: 'goose' },
  16: { kind: 'forward', to: 20 },
  19: { kind: 'inn', turns: 1 },
  23: { kind: 'goose' },
  26: { kind: 'back', to: 24 },
  27: { kind: 'goose' },
  30: { kind: 'ladder', to: 4 },
  31: { kind: 'well' },
  32: { kind: 'goose' },
  34: { kind: 'forward', to: 40 },
  37: { kind: 'ladder', to: 13 },
  39: { kind: 'ladder', to: 56 },
  43: { kind: 'maze', to: 33 },
  45: { kind: 'goose' },
  47: { kind: 'back', to: 44 },
  50: { kind: 'goose' },
  52: { kind: 'prison', turns: 2 },
  54: { kind: 'goose' },
  56: { kind: 'ladder', to: 39 },
  57: { kind: 'back', to: 55 },
  58: { kind: 'skeleton', to: 1 },
  59: { kind: 'goose' },
};

/** What happened during a move, in order, to tell it in the UI. */
export interface GooseEffect {
  square: number;
  kind: GooseKind | 'bounce' | 'finish';
  /** Pozzo: the player freed by the one who fell in. */
  freed?: number;
}

export interface GooseLast {
  player: number;
  /** Square the move started from. */
  from: number;
  dice: [number, number];
  /** Squares crossed one by one (jumps included), to animate the pawn. */
  path: number[];
  effects: GooseEffect[];
  /** Players who sat out their turn after this move (Locanda, Pozzo, Prigione). */
  skipped: number[];
}

export interface GooseState extends EarlyEndState {
  players: PlayerId[];
  /** Square of each player (0 = start). */
  pos: number[];
  /** Turns each player still has to sit out. */
  wait: number[];
  /** Who is down the Well (freed by the next one falling in). */
  well: boolean[];
  turn: number;
  /** Number of rolls made: changes on every roll, used to animate the dice. */
  rolls: number;
  last: GooseLast | null;
  winner: number | null;
  /** Who resigned. */
  out?: boolean[];
  /** The players agreed to a draw. */
  draw?: boolean;
}

export const gooseOver = (s: GooseState) => s.winner !== null || !!s.draw;

const stillIn = (s: GooseState) => s.players.filter((_, i) => !s.out?.[i]);

export type GooseMove = { type: 'roll' };

const fail = (error: string): MoveCheck<GooseMove> => ({ ok: false, error });

/**
 * Moves `steps` squares from `from` in direction `dir`, turning back at the
 * goal (the extra squares are walked backwards). Returns the squares crossed
 * and the final direction.
 */
function walk(from: number, steps: number, dir: 1 | -1): { path: number[]; dir: 1 | -1 } {
  const path: number[] = [];
  let p = from;
  for (let i = 0; i < steps; i++) {
    if (p === GOOSE_GOAL && dir === 1) dir = -1;
    if (p === 0 && dir === -1) dir = 1;
    p += dir;
    path.push(p);
  }
  return { path, dir };
}

/** Whose turn comes next, skipping (and counting down) those who must wait. */
function nextTurn(s: Pick<GooseState, 'turn' | 'wait' | 'well' | 'players' | 'out'>) {
  const wait = s.wait.slice();
  const well = s.well.slice();
  const skipped: number[] = [];
  let turn = s.turn;
  // Waits only go down, so someone is always found.
  for (;;) {
    turn = (turn + 1) % s.players.length;
    if (s.out?.[turn]) continue;
    if (wait[turn] === 0) break;
    wait[turn]--;
    if (wait[turn] === 0) well[turn] = false;
    skipped.push(turn);
  }
  return { turn, wait, well, skipped };
}

/** Applies a roll of `dice` for the current player. */
export function gooseRoll(s: GooseState, dice: [number, number]): GooseState {
  const me = s.turn;
  const total = dice[0] + dice[1];
  const wait = s.wait.slice();
  const well = s.well.slice();
  const effects: GooseEffect[] = [];

  let { path, dir } = walk(s.pos[me], total, 1);
  if (dir === -1) effects.push({ square: GOOSE_GOAL, kind: 'bounce' });
  let at = path.at(-1)!;

  // Geese can chain (a goose sends you onto another one): bounded anyway.
  for (let guard = 0; guard < 20; guard++) {
    const sq = GOOSE_SQUARES[at];
    if (!sq) break;
    effects.push({ square: at, kind: sq.kind });
    if (sq.kind === 'goose') {
      const again = walk(at, total, dir);
      if (again.dir !== dir && again.dir === -1) effects.push({ square: GOOSE_GOAL, kind: 'bounce' });
      dir = again.dir;
      path = path.concat(again.path);
      at = path.at(-1)!;
      continue;
    }
    if ('to' in sq) {
      at = sq.to;
      path.push(at);
    } else if (sq.kind === 'well') {
      s.players.forEach((_, i) => {
        if (i !== me && well[i] && s.pos[i] === at) {
          well[i] = false;
          wait[i] = 0;
          effects.at(-1)!.freed = i;
        }
      });
      well[me] = true;
      wait[me] = GOOSE_WELL_TURNS;
    } else {
      wait[me] = sq.turns;
    }
    break;
  }

  const pos = s.pos.slice();
  pos[me] = at;
  const base = { ...s, pos, rolls: s.rolls + 1 };
  if (at === GOOSE_GOAL) {
    effects.push({ square: at, kind: 'finish' });
    return { ...base, wait, well, winner: me, last: { player: me, from: s.pos[me], dice, path, effects, skipped: [] } };
  }
  const next = nextTurn({ ...s, wait, well });
  return {
    ...base,
    turn: next.turn,
    wait: next.wait,
    well: next.well,
    last: { player: me, from: s.pos[me], dice, path, effects, skipped: next.skipped },
  };
}

const die = () => 1 + randomInt(6);

const rules: TurnBasedGame<GooseState, GooseMove> = {
  id: 'goose',
  minPlayers: 2,
  maxPlayers: 4,

  setup: (players) => {
    const list = players.slice(0, 4);
    return {
      players: list,
      pos: list.map(() => 0),
      wait: list.map(() => 0),
      well: list.map(() => false),
      turn: 0,
      rolls: 0,
      last: null,
      winner: null,
    };
  },

  currentPlayer: (s) => (gooseOver(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (gooseOver(s)) return fail(msg('The game is over'));
    if (s.players[s.turn] !== player) return fail(msg("It's not your turn"));
    if (typeof move !== 'object' || move === null || (move as { type?: unknown }).type !== 'roll') {
      return fail(msg('Invalid move'));
    }
    return { ok: true, move: { type: 'roll' } };
  },

  applyMove: (s) => gooseRoll(s, [die(), die()]),

  result(s): GameResult | null {
    if (s.draw) return { winners: [], losers: s.players.filter((_, i) => s.out?.[i]) };
    return s.winner === null ? null : { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,

  isOut: (s, player) => !!s.out?.[s.players.indexOf(player)],
};

/** The pawn of `player` stops for good; the last one left wins. */
function resign(s: GooseState, player: PlayerId): GooseState {
  const me = s.players.indexOf(player);
  const next: GooseState = {
    ...s,
    out: s.players.map((_, i) => i === me || !!s.out?.[i]),
    wait: s.wait.map((n, i) => (i === me ? 0 : n)),
    well: s.well.map((w, i) => (i === me ? false : w)),
  };
  const left = stillIn(next);
  if (left.length === 1) return { ...next, winner: s.players.indexOf(left[0]) };
  if (s.turn !== me) return next;
  const { turn, wait, well } = nextTurn(next);
  return { ...next, turn, wait, well };
}

export const goose: TurnBasedGame<GooseState, GooseMove | EarlyEndMove> = withEarlyEnd(rules, {
  active: stillIn,
  resign,
  draw: (s) => ({ ...s, draw: true }),
  resignEnds: (s) => stillIn(s).length <= 2,
});

/** Computer move: there is nothing to choose, just roll. */
export const gooseCpuMove = (): GooseMove => ({ type: 'roll' });
