import { msg } from '../i18n';
import type { GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { randomInt } from '../random';
import {
  GOOSE_BOARDS,
  GOOSE_DESERT_TURNS,
  GOOSE_GOAL,
  GOOSE_OPTIONS,
  GOOSE_WELL_TURNS,
  isGooseBoard,
  isGoosePenalty,
  type GooseBoardId,
  type GooseKind,
  type GooseNextKind,
  type GooseTrapKind,
} from './goose-boards';

/** What happened during a move, in order, to tell it in the UI. */
export interface GooseEffect {
  square: number;
  kind: GooseKind | 'bounce' | 'finish' | 'formation' | 'hyperspace' | 'ghost';
  /** Well and Desert island: the player freed by the one who arrived. */
  freed?: number;
  /** A penalty that did nothing, thanks to the protection. */
  blocked?: boolean;
  /** Ice and web: whether the roll got the player out. */
  escaped?: boolean;
  /** The other player involved (e.g. who swapped places). */
  other?: number;
  /** Asteroids: squares walked back. */
  steps?: number;
}

export interface GooseLast {
  player: number;
  /** Square the move started from. */
  from: number;
  /** The dice that count: usually two, one in the fog, three with the booster. */
  dice: number[];
  /** Squares moved by the roll, when it isn't the sum of the dice. */
  total?: number;
  /** Squares crossed one by one (jumps included), to animate the pawn. */
  path: number[];
  effects: GooseEffect[];
  /** Players who sat out their turn after this move (Locanda, Pozzo, Prigione). */
  skipped: number[];
  /** Where everyone was before the move, when it moved other pawns too. */
  before?: number[];
  /** Players scared by the ghost on its way down, after this move. */
  scared?: number[];
}

/** What a player carries, on the boards that have it. */
export interface GooseStatus {
  /** Protected from the next penalty. */
  shield: boolean;
  /** Has the treasure map: no need for the exact roll. */
  map: boolean;
  /** What changes their next roll. */
  next: GooseNextKind | null;
  /** Held by the ice or the web, and the rolls already tried. */
  trap: { kind: GooseTrapKind; tries: number } | null;
}

export interface GooseState {
  /** Missing in the games started before there was more than one board. */
  board?: GooseBoardId;
  players: PlayerId[];
  /** Square of each player (0 = start). */
  pos: number[];
  /** Turns each player still has to sit out. */
  wait: number[];
  /** Who is down the Well, or on the Desert island (freed by the next one arriving). */
  well: boolean[];
  /** Missing on the classic board. */
  status?: GooseStatus[];
  /** Square of the ghost, in the castle. */
  ghost?: number;
  turn: number;
  /** Rolls already made in this turn (more than one when rolling again). */
  again?: number;
  /** Number of rolls made: changes on every roll, used to animate the dice. */
  rolls: number;
  last: GooseLast | null;
  winner: number | null;
}

export type GooseMove = { type: 'roll' };

/** Rolls to get out of the ice or the web: the last one always works. */
export const GOOSE_TRAP_TRIES = 3;
/** Most rolls in a turn. */
export const GOOSE_MAX_ROLLS = 3;
/** Where the ghost starts from, and the rooms it goes down at every round. */
export const GOOSE_GHOST_TOP = GOOSE_GOAL - 1;
export const GOOSE_GHOST_STEP = 3;

const fail = (error: string): MoveCheck<GooseMove> => ({ ok: false, error });
const die = () => 1 + randomInt(6);
const sum = (dice: readonly number[]) => dice.reduce((a, b) => a + b, 0);

export const gooseBoardOf = (s: Pick<GooseState, 'board'>) => GOOSE_BOARDS[s.board ?? 'classic'];

/**
 * Moves `steps` squares from `from` in direction `dir`, turning back at the
 * goal (the extra squares are walked backwards) unless `open`, and stopping at
 * the start. Returns the squares crossed and the final direction.
 */
function walk(from: number, steps: number, dir: 1 | -1, open = false): { path: number[]; dir: 1 | -1 } {
  const path: number[] = [];
  let p = from;
  for (let i = 0; i < steps; i++) {
    if (p === GOOSE_GOAL && dir === 1) {
      if (open) break;
      dir = -1;
    }
    if (p === 0 && dir === -1) break;
    p += dir;
    path.push(p);
  }
  return { path, dir };
}

type Turns = Pick<GooseState, 'turn' | 'wait' | 'well' | 'players' | 'pos' | 'status' | 'ghost'>;

/** Protection against a penalty: used up, if the player has it. */
function useShield(status: GooseStatus[] | undefined, player: number): boolean {
  if (!status?.[player].shield) return false;
  status[player] = { ...status[player], shield: false };
  return true;
}

/**
 * Whose turn comes next, skipping (and counting down) those who must wait.
 * In the castle, the ghost goes down when a round ends.
 */
function nextTurn(s: Turns) {
  const wait = s.wait.slice();
  const well = s.well.slice();
  const status = s.status?.slice();
  const skipped: number[] = [];
  const scared: number[] = [];
  let ghost = s.ghost;
  let turn = s.turn;
  // Waits only go down, and the ghost meets each square once on its way: someone is always found.
  for (;;) {
    turn = (turn + 1) % s.players.length;
    if (turn === 0 && ghost !== undefined) {
      const top = ghost === 0 ? GOOSE_GOAL : ghost;
      ghost = ghost === 0 ? GOOSE_GHOST_TOP : Math.max(0, ghost - GOOSE_GHOST_STEP);
      s.pos.forEach((p, i) => {
        if (p === 0 || p >= top || p < ghost! || useShield(status, i)) return;
        wait[i] = Math.max(wait[i], 1);
        scared.push(i);
      });
    }
    if (wait[turn] === 0) break;
    wait[turn]--;
    if (wait[turn] === 0) well[turn] = false;
    skipped.push(turn);
  }
  return { turn, wait, well, status, ghost, skipped, scared };
}

/** Dice to roll for the current player: the shooting star rolls two pairs. */
export const gooseDiceCount = (s: GooseState): number =>
  ({ fog: 1, booster: 3, star: 4 })[s.status?.[s.turn].next as string] ?? 2;

/** Applies a roll of `dice` (as many as `gooseDiceCount`) for the current player; `roll` is for any other die. */
export function gooseRoll(s: GooseState, rolled: number[], roll: () => number = die): GooseState {
  const me = s.turn;
  const from = s.pos[me];
  const { squares, special } = gooseBoardOf(s);
  const pos = s.pos.slice();
  const wait = s.wait.slice();
  const well = s.well.slice();
  const status = s.status?.map((x) => ({ ...x }));
  const mine = status?.[me];
  const effects: GooseEffect[] = [];
  const rolls = (s.again ?? 0) + 1;

  let dice = rolled;
  const change = mine?.next ?? null;
  if (mine) mine.next = null;
  if (change === 'star') {
    const pairs = [rolled.slice(0, 2), rolled.slice(2, 4)];
    dice = sum(pairs[1]) > sum(pairs[0]) ? pairs[1] : pairs[0];
  }
  let total = sum(dice);
  if (change === 'gravity') total = Math.max(1, Math.abs(dice[0] - dice[1]));
  if (change === 'potion') total *= 2;
  const double = dice.length === 2 && dice[0] === dice[1];

  let path: number[] = [];
  let at = from;
  let again = false;

  /** Another pawn is moved: what held it there doesn't any more. */
  const push = (i: number, to: number) => {
    if (to === pos[i]) return;
    pos[i] = to;
    if (status) status[i].trap = null;
    if (well[i]) {
      well[i] = false;
      wait[i] = 0;
    }
  };
  const others = s.players.map((_, i) => i).filter((i) => i !== me);
  const jump = (to: number) => {
    if (to === at) return;
    at = to;
    path.push(at);
  };

  // Held by the ice or the web: the roll must get the player out first.
  const trap = mine?.trap;
  const held = !!trap && !(trap.kind === 'ice' ? total % 2 === 0 : double) && trap.tries + 1 < GOOSE_TRAP_TRIES;
  if (mine && trap) {
    mine.trap = held ? { ...trap, tries: trap.tries + 1 } : null;
    effects.push({ square: from, kind: trap.kind, escaped: !held });
  }

  if (!held) {
    let dir: 1 | -1 = change === 'mutiny' ? -1 : 1;
    const go = () => {
      const w = walk(at, total, dir, mine?.map);
      if (w.dir !== dir) effects.push({ square: GOOSE_GOAL, kind: 'bounce' });
      dir = w.dir;
      path = path.concat(w.path);
      at = path.at(-1) ?? at;
    };
    go();

    // Geese can chain (a goose sends you onto another one): bounded anyway.
    for (let guard = 0; guard < 20; guard++) {
      const sq = squares[at];
      if (!sq) break;
      const effect: GooseEffect = { square: at, kind: sq.kind };
      effects.push(effect);
      if (sq.kind === 'goose' || sq.kind === 'flock' || sq.kind === 'sails' || sq.kind === 'rocket') {
        go();
        continue;
      }
      if (isGoosePenalty(sq.kind) && useShield(status, me)) {
        effect.blocked = true;
        break;
      }
      if ('to' in sq) {
        jump(sq.to);
        break;
      }
      if ('turns' in sq) {
        wait[me] = sq.turns;
        break;
      }
      switch (sq.kind) {
        case 'well':
        case 'desert':
          for (const i of others) {
            if (!well[i] || s.pos[i] !== at) continue;
            well[i] = false;
            wait[i] = 0;
            effect.freed = i;
          }
          well[me] = true;
          wait[me] = sq.kind === 'well' ? GOOSE_WELL_TURNS : GOOSE_DESERT_TURNS;
          break;
        case 'nest':
        case 'shield':
        case 'candle':
          mine!.shield = true;
          break;
        case 'map':
          mine!.map = true;
          break;
        case 'ice':
        case 'web':
          mine!.trap = { kind: sq.kind, tries: 0 };
          break;
        case 'parrot':
        case 'cat':
          again = true;
          break;
        case 'slipstream':
        case 'boarding': {
          const ahead = others.filter((i) => pos[i] > at).sort((a, b) => pos[a] - pos[b])[0];
          if (ahead === undefined) break;
          effect.other = ahead;
          const here = at;
          jump(pos[ahead]);
          if (sq.kind === 'boarding') push(ahead, here);
          break;
        }
        case 'mirror': {
          const near = [...others].sort((a, b) => Math.abs(pos[a] - at) - Math.abs(pos[b] - at))[0];
          effect.other = near;
          const here = at;
          jump(pos[near]);
          push(near, here);
          break;
        }
        case 'cannon': {
          const first = [...others].sort((a, b) => pos[b] - pos[a])[0];
          effect.other = first;
          push(first, Math.max(0, pos[first] - 5));
          break;
        }
        case 'kraken':
          for (const i of others) if (Math.abs(pos[i] - at) <= 3) push(i, pos[i] - 4);
          path = path.concat(walk(at, 4, -1).path);
          at = path.at(-1)!;
          break;
        case 'blackhole':
          jump(Math.min(at, ...others.map((i) => pos[i])));
          break;
        case 'asteroids':
          effect.steps = roll();
          path = path.concat(walk(at, effect.steps, -1).path);
          at = path.at(-1)!;
          break;
        case 'alien':
          jump(from);
          break;
        default:
          mine!.next = sq.kind;
      }
      break;
    }

    // Flying in formation: who is on the same square moves on together.
    if (special === 'formation' && at > 0 && at <= GOOSE_GOAL - 3) {
      const here = others.filter((i) => pos[i] === at);
      if (here.length > 0) {
        effects.push({ square: at, kind: 'formation', other: here[0] });
        for (const i of here) push(i, at + 2);
        path.push(at + 1, at + 2);
        at += 2;
        // Off the square it stopped on: nothing holds it there.
        mine!.trap = null;
      }
    }
    if (special === 'ghost' && at === s.ghost && at > 0 && !useShield(status, me)) {
      effects.push({ square: at, kind: 'ghost' });
      wait[me] = Math.max(wait[me], 1);
    }
    if (special === 'hyperspace' && double && rolls === 1 && at !== GOOSE_GOAL) {
      effects.push({ square: at, kind: 'hyperspace' });
      again = true;
    }
  }

  pos[me] = at;
  const last: GooseLast = { player: me, from, dice, path, effects, skipped: [] };
  if (total !== sum(dice)) last.total = total;
  if (others.some((i) => pos[i] !== s.pos[i])) last.before = s.pos;
  const base: GooseState = { ...s, pos, wait, well, rolls: s.rolls + 1, last };
  if (status) {
    base.status = status;
    base.again = 0;
  }
  if (at === GOOSE_GOAL) {
    effects.push({ square: at, kind: 'finish' });
    return { ...base, winner: me };
  }
  if (again && rolls < GOOSE_MAX_ROLLS && wait[me] === 0) return { ...base, again: rolls };

  const { skipped, scared, ...next } = nextTurn(base);
  last.skipped = skipped;
  if (scared.length > 0) last.scared = scared;
  const after: GooseState = { ...base, turn: next.turn, wait: next.wait, well: next.well };
  if (next.status) after.status = next.status;
  if (next.ghost !== undefined) after.ghost = next.ghost;
  return after;
}

export const goose: TurnBasedGame<GooseState, GooseMove> = {
  id: 'goose',
  minPlayers: 2,
  maxPlayers: 4,
  options: GOOSE_OPTIONS,

  setup: (players, options?: GameOptions) => {
    const list = players.slice(0, 4);
    const board = isGooseBoard(options?.board) ? options.board : 'classic';
    const s: GooseState = {
      board,
      players: list,
      pos: list.map(() => 0),
      wait: list.map(() => 0),
      well: list.map(() => false),
      turn: 0,
      rolls: 0,
      last: null,
      winner: null,
    };
    if (board !== 'classic') s.status = list.map(() => ({ shield: false, map: false, next: null, trap: null }));
    if (GOOSE_BOARDS[board].special === 'ghost') s.ghost = GOOSE_GHOST_TOP;
    return s;
  },

  currentPlayer: (s) => (s.winner !== null ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winner !== null) return fail(msg('The game is over'));
    if (s.players[s.turn] !== player) return fail(msg("It's not your turn"));
    if (typeof move !== 'object' || move === null || (move as { type?: unknown }).type !== 'roll') {
      return fail(msg('Invalid move'));
    }
    return { ok: true, move: { type: 'roll' } };
  },

  applyMove: (s) => gooseRoll(s, Array.from({ length: gooseDiceCount(s) }, die)),

  result(s): GameResult | null {
    return s.winner === null ? null : { winners: [s.players[s.winner]] };
  },

  participants: (s) => s.players,
};

/** Computer move: there is nothing to choose, just roll. */
export const gooseCpuMove = (): GooseMove => ({ type: 'roll' });
