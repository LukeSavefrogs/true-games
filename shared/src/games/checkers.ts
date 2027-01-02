import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';
import { randomItem } from '../random';

/**
 * Italian Checkers on an 8×8 board. Cells are numbered row * 8 + col, row 0 at
 * the bottom (the side of players[0], white, who moves first) and col 0 on
 * the left. The pieces stand on the dark cells, (row + col) odd: each player
 * has a dark cell in the bottom right corner, as the Italian rules want.
 */
export const CHECKERS_SIZE = 8;

/** w/b = white/black man, W/B = white/black king (a promoted man). */
export type CheckersPiece = 'w' | 'b' | 'W' | 'B';
export type CheckersCell = CheckersPiece | null;
export type CheckersSide = 0 | 1;
export type CheckersCapture = 'forced' | 'free';
export type CheckersTimer = 'none' | 'turn30' | 'turn60' | 'clock5' | 'clock10';
export type CheckersEnd = 'pieces' | 'blocked' | 'time' | 'agreement' | 'repetition' | 'quiet' | 'resign';

/** Seconds for each move ("turn" timers): a move not made in time is played at random. */
export const CHECKERS_TURN_SECONDS: Record<'turn30' | 'turn60', number> = { turn30: 30, turn60: 60 };
/** Minutes on each player's clock ("clock" timers): who runs out of time loses. */
export const CHECKERS_CLOCK_MINUTES: Record<'clock5' | 'clock10', number> = { clock5: 5, clock10: 10 };
/** Moves of each player in a row with no captures and no man moved: then it's a draw. */
export const CHECKERS_QUIET_MOVES = 40;
/** Times the same position (same player to move) must occur for a draw. */
export const CHECKERS_REPETITIONS = 3;

// The numbers in the labels are the constants above (checked by the tests).
export const CHECKERS_OPTIONS: readonly GameOption[] = [
  {
    id: 'capture',
    label: msg('Captures'),
    default: 'forced',
    choices: [
      { value: 'forced', label: msg('Forced captures (classic)') },
      { value: 'free', label: msg('Optional captures') },
    ],
  },
  {
    id: 'menTakeKings',
    label: msg('Men can capture kings'),
    description: msg("In the classic Italian rules a man can't capture a king."),
    default: false,
  },
  {
    id: 'timer',
    label: msg('Time'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('No limits') },
      { value: 'turn30', label: msg('Timed: 30 seconds per move') },
      { value: 'turn60', label: msg('Timed: 60 seconds per move') },
      { value: 'clock5', label: msg('Timed: 5 minutes each') },
      { value: 'clock10', label: msg('Timed: 10 minutes each') },
    ],
  },
];

/** A whole move: the cells visited (start, landings) and the pieces captured, in order. */
export interface CheckersPlay {
  path: number[];
  captured: number[];
  /** Kings among `captured`, in the same order. */
  kings: boolean[];
  /** Made by a king. */
  byKing: boolean;
  /** A man reaching the last row. */
  promotes: boolean;
}

/** The rule variants that change which moves are legal. */
export interface CheckersRules {
  capture: CheckersCapture;
  /** Men can capture kings too (not in the Italian rules). */
  menTakeKings: boolean;
}

export type CheckersMove = { path: number[] } | { draw: 'offer' | 'accept' | 'decline' } | { resign: true };

export interface CheckersState {
  /** [white, black]: white starts. */
  players: PlayerId[];
  capture: CheckersCapture;
  menTakeKings: boolean;
  timer: CheckersTimer;
  board: CheckersCell[];
  turn: CheckersSide;
  /** Moves played, by both. */
  moves: number;
  /** The last move, with the pieces it captured (to show them leaving). */
  last: { path: number[]; captured: number[]; taken: CheckersPiece[]; promoted: boolean } | null;
  /** The last move was played by itself, because time ran out. */
  auto: boolean;
  /** Moves in a row with no captures and no man moved. */
  quiet: number;
  /** Positions since the last capture or man move (they can't come back after one). */
  seen: string[];
  /** Side that offered a draw, still waiting for an answer. */
  drawOffer: CheckersSide | null;
  /** Move count of the last offer of each side: one offer per turn. */
  offeredAt: [number, number];
  /** Indices of the winners when the game is over (empty = draw). */
  winners: CheckersSide[] | null;
  end: CheckersEnd | null;
  /** Time left on each clock (ms) when the current turn started ("clock" timers). */
  clocks: [number, number] | null;
  turnStart: number;
  /** When the current move times out (ms since the epoch). */
  deadline: number | null;
}

export const checkersRow = (cell: number) => Math.floor(cell / CHECKERS_SIZE);
export const checkersCol = (cell: number) => cell % CHECKERS_SIZE;
export const checkersDark = (cell: number) => (checkersRow(cell) + checkersCol(cell)) % 2 === 1;
export const checkersSide = (p: CheckersPiece): CheckersSide => (p === 'w' || p === 'W' ? 0 : 1);
export const checkersIsKing = (p: CheckersPiece) => p === 'W' || p === 'B';

/** 12 men each on the dark cells of the three nearest rows. */
export function checkersStartBoard(): CheckersCell[] {
  return Array.from({ length: CHECKERS_SIZE * CHECKERS_SIZE }, (_, i) =>
    !checkersDark(i) ? null : checkersRow(i) < 3 ? 'w' : checkersRow(i) > 4 ? 'b' : null,
  );
}

/** Diagonal steps [drow, dcol]: forward first for white. */
const DIRS = [
  [1, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
] as const;

function step(cell: number, dr: number, dc: number, k = 1): number | null {
  const r = checkersRow(cell) + dr * k;
  const c = checkersCol(cell) + dc * k;
  return r < 0 || r >= CHECKERS_SIZE || c < 0 || c >= CHECKERS_SIZE ? null : r * CHECKERS_SIZE + c;
}

const dirsOf = (p: CheckersPiece) =>
  checkersIsKing(p) ? DIRS : checkersSide(p) === 0 ? DIRS.slice(0, 2) : DIRS.slice(2);
const lastRow = (side: CheckersSide) => (side === 0 ? CHECKERS_SIZE - 1 : 0);

/**
 * Every capture sequence of the piece on `from`, followed to the end: a
 * piece can't be jumped twice and is removed only at the end of the move;
 * a man can't capture kings (unless `menTakeKings`), and stops when it
 * reaches the last row.
 */
function captures(board: CheckersCell[], from: number, menTakeKings: boolean): CheckersPlay[] {
  const piece = board[from]!;
  const side = checkersSide(piece);
  const king = checkersIsKing(piece);
  const out: CheckersPlay[] = [];
  const walk = (at: number, path: number[], captured: number[], kings: boolean[]) => {
    let more = false;
    const stopped = !king && checkersRow(at) === lastRow(side) && captured.length > 0;
    if (!stopped) {
      for (const [dr, dc] of dirsOf(piece)) {
        const over = step(at, dr, dc);
        const land = step(at, dr, dc, 2);
        if (over === null || land === null || captured.includes(over)) continue;
        const target = board[over];
        if (!target || checkersSide(target) === side || (!king && !menTakeKings && checkersIsKing(target))) continue;
        // The start cell is empty once the piece has left it.
        if (board[land] !== null && land !== from) continue;
        more = true;
        walk(land, [...path, land], [...captured, over], [...kings, checkersIsKing(target)]);
      }
    }
    if (!more && captured.length) {
      out.push({ path, captured, kings, byKing: king, promotes: !king && checkersRow(at) === lastRow(side) });
    }
  };
  walk(from, [from], [], []);
  return out;
}

/**
 * Italian priorities among the captures: the most pieces; then with the
 * king rather than a man; then the most kings; then the one meeting a king first.
 * Returns > 0 if `a` comes before `b`.
 */
function priority(a: CheckersPlay, b: CheckersPlay): number {
  if (a.captured.length !== b.captured.length) return a.captured.length - b.captured.length;
  if (a.byKing !== b.byKing) return a.byKing ? 1 : -1;
  const ka = a.kings.filter(Boolean).length;
  const kb = b.kings.filter(Boolean).length;
  if (ka !== kb) return ka - kb;
  for (let i = 0; i < a.kings.length; i++) if (a.kings[i] !== b.kings[i]) return a.kings[i] ? 1 : -1;
  return 0;
}

/** The legal moves of `side`. With forced captures only the captures with the highest priority. */
export function checkersMoves(
  board: CheckersCell[],
  side: CheckersSide,
  { capture, menTakeKings }: CheckersRules,
): CheckersPlay[] {
  const takes: CheckersPlay[] = [];
  const slides: CheckersPlay[] = [];
  for (let from = 0; from < board.length; from++) {
    const piece = board[from];
    if (!piece || checkersSide(piece) !== side) continue;
    takes.push(...captures(board, from, menTakeKings));
    for (const [dr, dc] of dirsOf(piece)) {
      const to = step(from, dr, dc);
      if (to === null || board[to] !== null) continue;
      const king = checkersIsKing(piece);
      slides.push({
        path: [from, to],
        captured: [],
        kings: [],
        byKing: king,
        promotes: !king && checkersRow(to) === lastRow(side),
      });
    }
  }
  if (capture === 'free') return [...takes, ...slides];
  if (!takes.length) return slides;
  const best = takes.reduce((b, m) => (priority(m, b) > 0 ? m : b));
  return takes.filter((m) => priority(m, best) === 0);
}

/** The board after a legal move. */
export function checkersApply(
  board: CheckersCell[],
  play: Pick<CheckersPlay, 'path' | 'captured' | 'promotes'>,
): CheckersCell[] {
  const next = board.slice();
  const from = play.path[0];
  const to = play.path[play.path.length - 1];
  const piece = next[from]!;
  next[from] = null;
  for (const c of play.captured) next[c] = null;
  next[to] = play.promotes ? (checkersSide(piece) === 0 ? 'W' : 'B') : piece;
  return next;
}

const samePath = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

const positionKey = (board: CheckersCell[], turn: CheckersSide) => board.map((c) => c ?? '.').join('') + turn;

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

function deadlineFor(
  timer: CheckersTimer,
  clocks: [number, number] | null,
  turn: CheckersSide,
  now: number,
): number | null {
  if (timer === 'turn30' || timer === 'turn60') return now + CHECKERS_TURN_SECONDS[timer] * 1000;
  return clocks ? now + clocks[turn] : null;
}

const spend = (s: CheckersState, now: number) =>
  s.clocks &&
  (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - (now - s.turnStart)) : ms)) as [number, number]);

/** Plays a move already checked. */
function play(s: CheckersState, move: CheckersPlay, now: number, auto: boolean): CheckersState {
  const board = checkersApply(s.board, move);
  const turn = (1 - s.turn) as CheckersSide;
  const man = !checkersIsKing(s.board[move.path[0]]!);
  const reset = man || move.captured.length > 0;
  const quiet = reset ? 0 : s.quiet + 1;
  const key = positionKey(board, turn);
  const seen = reset ? [key] : [...s.seen, key];
  let winners: CheckersSide[] | null = null;
  let end: CheckersEnd | null = null;
  if (!checkersMoves(board, turn, s).length) {
    // No pieces left, or all blocked: who can't move loses.
    winners = [s.turn];
    end = board.some((c) => c && checkersSide(c) === turn) ? 'blocked' : 'pieces';
  } else if (seen.filter((k) => k === key).length >= CHECKERS_REPETITIONS) {
    winners = [];
    end = 'repetition';
  } else if (quiet >= CHECKERS_QUIET_MOVES * 2) {
    winners = [];
    end = 'quiet';
  }
  const clocks = spend(s, now);
  return {
    ...s,
    board,
    turn,
    moves: s.moves + 1,
    last: {
      path: move.path,
      captured: move.captured,
      taken: move.captured.map((c) => s.board[c]!),
      promoted: move.promotes,
    },
    auto,
    quiet,
    seen,
    // Moving instead of answering turns the offer down.
    drawOffer: s.drawOffer === s.turn ? s.drawOffer : null,
    winners,
    end,
    clocks,
    turnStart: now,
    deadline: winners ? null : deadlineFor(s.timer, clocks, turn, now),
  };
}

const fail = (error: string): MoveCheck<CheckersMove> => ({ ok: false, error });

export const checkers: TurnBasedGame<CheckersState, CheckersMove> = {
  id: 'checkers',
  minPlayers: 2,
  maxPlayers: 2,
  options: CHECKERS_OPTIONS,

  setup(players, options?: GameOptions) {
    const capture = pick<CheckersCapture>(options?.capture, ['forced', 'free'], 'forced');
    const timer = pick<CheckersTimer>(options?.timer, ['none', 'turn30', 'turn60', 'clock5', 'clock10'], 'none');
    const clockMs = timer === 'clock5' || timer === 'clock10' ? CHECKERS_CLOCK_MINUTES[timer] * 60_000 : null;
    const clocks: [number, number] | null = clockMs === null ? null : [clockMs, clockMs];
    const board = checkersStartBoard();
    const now = Date.now();
    return {
      players: players.slice(0, 2),
      capture,
      menTakeKings: options?.menTakeKings === true,
      timer,
      board,
      turn: 0,
      moves: 0,
      last: null,
      auto: false,
      quiet: 0,
      seen: [positionKey(board, 0)],
      drawOffer: null,
      offeredAt: [-1, -1],
      winners: null,
      end: null,
      clocks,
      turnStart: now,
      deadline: deadlineFor(timer, clocks, 0, now),
    };
  },

  currentPlayer: (s) => (s.winners ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('The game is over'));
    const side = s.players.indexOf(player);
    if (side < 0) return fail(msg("You're not in this game"));
    // The clock ran out but the server hasn't applied it yet (its timer can be a few ms late).
    if (s.clocks && s.deadline !== null && Date.now() > s.deadline) return fail(msg("Time's up"));
    const raw = typeof move === 'object' && move !== null ? (move as Record<string, unknown>) : {};
    if ('resign' in raw) return raw.resign === true ? { ok: true, move: { resign: true } } : fail(msg('Invalid move'));
    if ('draw' in raw) {
      const draw = raw.draw;
      if (draw === 'offer') {
        if (side !== s.turn) return fail(msg("It's not your turn"));
        if (s.drawOffer !== null || s.offeredAt[side] === s.moves) return fail(msg('You already offered a draw'));
        return { ok: true, move: { draw } };
      }
      if (draw === 'accept' || draw === 'decline') {
        if (s.drawOffer === null || s.drawOffer === side) return fail(msg('No draw offer'));
        return { ok: true, move: { draw } };
      }
      return fail(msg('Invalid move'));
    }
    if (side !== s.turn) return fail(msg("It's not your turn"));
    const path = raw.path;
    if (
      !Array.isArray(path) ||
      path.length < 2 ||
      path.length > 13 ||
      !path.every((c) => Number.isInteger(c) && c >= 0 && c < 64)
    ) {
      return fail(msg('Invalid move'));
    }
    const legal = checkersMoves(s.board, s.turn, s);
    const found = legal.find((m) => samePath(m.path, path as number[]));
    if (found) return { ok: true, move: { path: found.path } };
    // A capture skipped, or a weaker one, when captures are forced.
    if (s.capture === 'forced' && legal[0]?.captured.length)
      return fail(msg('You must capture, following the capture rules'));
    return fail(msg('Invalid move'));
  },

  applyMove(s, move, player) {
    if ('resign' in move) {
      const now = Date.now();
      return {
        ...s,
        drawOffer: null,
        winners: [(1 - s.players.indexOf(player)) as CheckersSide],
        end: 'resign',
        clocks: spend(s, now),
        turnStart: now,
        deadline: null,
      };
    }
    if ('draw' in move) {
      const side = s.players.indexOf(player) as CheckersSide;
      if (move.draw === 'offer') {
        const offeredAt = s.offeredAt.map((m, i) => (i === side ? s.moves : m)) as [number, number];
        return { ...s, drawOffer: side, offeredAt, auto: false };
      }
      if (move.draw === 'decline') return { ...s, drawOffer: null };
      const now = Date.now();
      return {
        ...s,
        drawOffer: null,
        winners: [],
        end: 'agreement',
        clocks: spend(s, now),
        turnStart: now,
        deadline: null,
      };
    }
    const found = checkersMoves(s.board, s.turn, s).find((m) => samePath(m.path, move.path))!;
    return play(s, found, Date.now(), false);
  },

  result: (s): GameResult | null => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s) => checkersView(s),

  deadline: (s) => (s.winners ? null : s.deadline),

  expire(s, now) {
    if (s.winners || s.deadline === null || s.deadline > now) return s;
    if (s.clocks) {
      // Out of time on the clock: the opponent wins.
      const clocks = s.clocks.map((ms, i) => (i === s.turn ? 0 : ms)) as [number, number];
      return {
        ...s,
        clocks,
        winners: [(1 - s.turn) as CheckersSide],
        end: 'time',
        drawOffer: null,
        deadline: null,
        turnStart: now,
      };
    }
    // Out of time for the move: a legal one is played at random.
    const legal = checkersMoves(s.board, s.turn, s);
    return play(s, randomItem(legal), now, true);
  },
};

export interface CheckersView extends Omit<CheckersState, 'seen'> {
  /** Time left on each clock right now (ms). */
  clockLeft: [number, number] | null;
  /** Time left for the current move ("turn" timers, ms). */
  turnLeft: number | null;
}

/** The state with the time left, as of `now` (the positions seen aren't needed). */
export function checkersView(s: CheckersState, now = Date.now()): CheckersView {
  const { seen: _seen, ...rest } = s;
  const over = s.winners !== null;
  const elapsed = over ? 0 : Math.max(0, now - s.turnStart);
  return {
    ...rest,
    clockLeft:
      s.clocks && (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - elapsed) : ms)) as [number, number]),
    turnLeft: !over && !s.clocks && s.deadline !== null ? Math.max(0, s.deadline - now) : null,
  };
}

/* Computer: negamax with alpha-beta pruning on material, advancement and center. */

const WIN = 1_000_000;
const MAN = 100;
const KING = 170;

/** Score of the board for `side`. */
export function checkersEvaluate(board: CheckersCell[], side: CheckersSide): number {
  let score = 0;
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (!p) continue;
    const mine = checkersSide(p) === side ? 1 : -1;
    const r = checkersRow(i);
    const c = checkersCol(i);
    let v: number;
    if (checkersIsKing(p)) v = KING + (3.5 - Math.abs(c - 3.5)) * 2 + (3.5 - Math.abs(r - 3.5)) * 2;
    else {
      const ahead = checkersSide(p) === 0 ? r : 7 - r;
      // Forward, toward promotion; the back row kept guards against enemy kings.
      v = MAN + ahead * 4 + (ahead === 0 ? 6 : 0) + (c > 0 && c < 7 ? 2 : 0);
    }
    score += mine * v;
  }
  return score;
}

function negamax(
  board: CheckersCell[],
  side: CheckersSide,
  rules: CheckersRules,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
): number {
  const moves = checkersMoves(board, side, rules);
  if (!moves.length) return ply - WIN;
  if (depth <= 0) return checkersEvaluate(board, side);
  // Captures first: they make the pruning faster.
  moves.sort((a, b) => b.captured.length - a.captured.length);
  let best = -Infinity;
  for (const m of moves) {
    const score = -negamax(
      checkersApply(board, m),
      (1 - side) as CheckersSide,
      rules,
      depth - 1,
      ply + 1,
      -beta,
      -alpha,
    );
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Computer move: looks `depth` moves ahead; `mistakeRate` = probability of playing at random. */
export function checkersCpuMove(
  s: Pick<CheckersState, 'board' | 'turn' | 'capture' | 'menTakeKings'>,
  depth = 4,
  mistakeRate = 0,
): number[] {
  const legal = checkersMoves(s.board, s.turn, s);
  if (Math.random() < mistakeRate) return randomItem(legal).path;
  let best = -Infinity;
  let options: CheckersPlay[] = [];
  for (const m of legal) {
    const score = -negamax(
      checkersApply(s.board, m),
      (1 - s.turn) as CheckersSide,
      s,
      depth - 1,
      1,
      -Infinity,
      Infinity,
    );
    if (score > best) {
      best = score;
      options = [m];
    } else if (score === best) options.push(m);
  }
  return randomItem(options).path;
}

/** The computer accepts a draw when it isn't ahead. */
export const checkersCpuAcceptsDraw = (s: Pick<CheckersState, 'board'>, side: CheckersSide) =>
  checkersEvaluate(s.board, side) <= 0;
