import { msg } from '../i18n';
import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { randomInt } from '../random';

/** Last square: who lands on it with the exact roll wins. 0 is the start. */
export const OCA_GOAL = 63;
/** Most turns spent in the Well when nobody comes to free you. */
export const OCA_WELL_TURNS = 3;

export type OcaJumpKind = 'ponte' | 'scala' | 'avanti' | 'indietro' | 'labirinto' | 'scheletro';

/** What a special square does to who stops on it. */
export type OcaSquare =
  | { kind: 'oca' }
  | { kind: OcaJumpKind; to: number }
  | { kind: 'locanda' | 'prigione'; turns: number }
  | { kind: 'pozzo' };

export type OcaKind = OcaSquare['kind'];

/**
 * Special squares of the board. Ladders work both ways: up from their foot,
 * down from their top. Every other jump lands on a plain square, so effects
 * never chain except through the geese.
 */
export const OCA_SQUARES: Readonly<Record<number, OcaSquare>> = {
  4: { kind: 'scala', to: 30 },
  5: { kind: 'oca' },
  6: { kind: 'ponte', to: 12 },
  9: { kind: 'oca' },
  13: { kind: 'scala', to: 37 },
  14: { kind: 'oca' },
  16: { kind: 'avanti', to: 20 },
  19: { kind: 'locanda', turns: 1 },
  23: { kind: 'oca' },
  26: { kind: 'indietro', to: 24 },
  27: { kind: 'oca' },
  30: { kind: 'scala', to: 4 },
  31: { kind: 'pozzo' },
  32: { kind: 'oca' },
  34: { kind: 'avanti', to: 40 },
  37: { kind: 'scala', to: 13 },
  39: { kind: 'scala', to: 56 },
  43: { kind: 'labirinto', to: 33 },
  45: { kind: 'oca' },
  47: { kind: 'indietro', to: 44 },
  50: { kind: 'oca' },
  52: { kind: 'prigione', turns: 2 },
  54: { kind: 'oca' },
  56: { kind: 'scala', to: 39 },
  57: { kind: 'indietro', to: 55 },
  58: { kind: 'scheletro', to: 1 },
  59: { kind: 'oca' },
};

/** What happened during a move, in order, to tell it in the UI. */
export interface OcaEffect {
  square: number;
  kind: OcaKind | 'rimbalzo' | 'arrivo';
  /** Pozzo: the player freed by the one who fell in. */
  freed?: number;
}

export interface OcaLast {
  player: number;
  /** Square the move started from. */
  from: number;
  dice: [number, number];
  /** Squares crossed one by one (jumps included), to animate the pawn. */
  path: number[];
  effects: OcaEffect[];
  /** Players who sat out their turn after this move (Locanda, Pozzo, Prigione). */
  skipped: number[];
}

export interface OcaState {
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
  last: OcaLast | null;
  winner: number | null;
}

export type OcaMove = { type: 'roll' };

const fail = (error: string): MoveCheck<OcaMove> => ({ ok: false, error });

/**
 * Moves `steps` squares from `from` in direction `dir`, turning back at the
 * goal (the extra squares are walked backwards). Returns the squares crossed
 * and the final direction.
 */
function walk(from: number, steps: number, dir: 1 | -1): { path: number[]; dir: 1 | -1 } {
  const path: number[] = [];
  let p = from;
  for (let i = 0; i < steps; i++) {
    if (p === OCA_GOAL && dir === 1) dir = -1;
    if (p === 0 && dir === -1) dir = 1;
    p += dir;
    path.push(p);
  }
  return { path, dir };
}

/** Whose turn comes next, skipping (and counting down) those who must wait. */
function nextTurn(s: Pick<OcaState, 'turn' | 'wait' | 'well' | 'players'>) {
  const wait = s.wait.slice();
  const well = s.well.slice();
  const skipped: number[] = [];
  let turn = s.turn;
  // Waits only go down, so someone is always found.
  for (;;) {
    turn = (turn + 1) % s.players.length;
    if (wait[turn] === 0) break;
    wait[turn]--;
    if (wait[turn] === 0) well[turn] = false;
    skipped.push(turn);
  }
  return { turn, wait, well, skipped };
}

/** Applies a roll of `dice` for the current player. */
export function ocaRoll(s: OcaState, dice: [number, number]): OcaState {
  const me = s.turn;
  const total = dice[0] + dice[1];
  const wait = s.wait.slice();
  const well = s.well.slice();
  const effects: OcaEffect[] = [];

  let { path, dir } = walk(s.pos[me], total, 1);
  if (dir === -1) effects.push({ square: OCA_GOAL, kind: 'rimbalzo' });
  let at = path.at(-1)!;

  // Geese can chain (a goose sends you onto another one): bounded anyway.
  for (let guard = 0; guard < 20; guard++) {
    const sq = OCA_SQUARES[at];
    if (!sq) break;
    effects.push({ square: at, kind: sq.kind });
    if (sq.kind === 'oca') {
      const again = walk(at, total, dir);
      if (again.dir !== dir && again.dir === -1) effects.push({ square: OCA_GOAL, kind: 'rimbalzo' });
      dir = again.dir;
      path = path.concat(again.path);
      at = path.at(-1)!;
      continue;
    }
    if ('to' in sq) {
      at = sq.to;
      path.push(at);
    } else if (sq.kind === 'pozzo') {
      s.players.forEach((_, i) => {
        if (i !== me && well[i] && s.pos[i] === at) {
          well[i] = false;
          wait[i] = 0;
          effects.at(-1)!.freed = i;
        }
      });
      well[me] = true;
      wait[me] = OCA_WELL_TURNS;
    } else {
      wait[me] = sq.turns;
    }
    break;
  }

  const pos = s.pos.slice();
  pos[me] = at;
  const base = { ...s, pos, rolls: s.rolls + 1 };
  if (at === OCA_GOAL) {
    effects.push({ square: at, kind: 'arrivo' });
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

export const oca: TurnBasedGame<OcaState, OcaMove> = {
  id: 'oca',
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

  currentPlayer: (s) => (s.winner !== null ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    if (typeof move !== 'object' || move === null || (move as { type?: unknown }).type !== 'roll') {
      return fail(msg('Mossa non valida'));
    }
    return { ok: true, move: { type: 'roll' } };
  },

  applyMove: (s) => ocaRoll(s, [die(), die()]),

  result(s): GameResult | null {
    return s.winner === null ? null : { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,
};

/** Computer move: there is nothing to choose, just roll. */
export const ocaCpuMove = (): OcaMove => ({ type: 'roll' });
