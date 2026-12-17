import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

/**
 * Dama Italiana on an 8×8 board. Cells are numbered row * 8 + col, row 0 at
 * the bottom (the side of players[0], white, who moves first) and col 0 on
 * the left. The pieces stand on the dark cells, (row + col) odd: each player
 * has a dark cell in the bottom right corner, as the Italian rules want.
 */
export const DAMA_SIZE = 8;

/** w/b = white/black man, W/B = white/black king (dama). */
export type DamaPiece = 'w' | 'b' | 'W' | 'B';
export type DamaCell = DamaPiece | null;
export type DamaSide = 0 | 1;
export type DamaCapture = 'forced' | 'free';
export type DamaTimer = 'none' | 'turn30' | 'turn60' | 'clock5' | 'clock10';
export type DamaEnd = 'pieces' | 'blocked' | 'time' | 'agreement' | 'repetition' | 'quiet';

/** Seconds for each move ("turn" timers): a move not made in time is played at random. */
export const DAMA_TURN_SECONDS: Record<'turn30' | 'turn60', number> = { turn30: 30, turn60: 60 };
/** Minutes on each player's clock ("clock" timers): who runs out of time loses. */
export const DAMA_CLOCK_MINUTES: Record<'clock5' | 'clock10', number> = { clock5: 5, clock10: 10 };
/** Moves of each player in a row with no captures and no man moved: then it's a draw. */
export const DAMA_QUIET_MOVES = 40;
/** Times the same position (same player to move) must occur for a draw. */
export const DAMA_REPETITIONS = 3;

// The numbers in the labels are the constants above (checked by the tests).
export const DAMA_OPTIONS: readonly GameOption[] = [
  {
    id: 'capture',
    label: msg('Presa'),
    default: 'forced',
    choices: [
      { value: 'forced', label: msg('Con presa obbligatoria (classica)') },
      { value: 'free', label: msg('Senza presa obbligatoria (facoltativa)') },
    ],
  },
  {
    id: 'menTakeKings',
    label: msg('Le pedine possono prendere le dame'),
    description: msg('Nella regola italiana classica la pedina non può mangiare la dama.'),
    default: false,
  },
  {
    id: 'timer',
    label: msg('Tempo'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('Senza limiti') },
      { value: 'turn30', label: msg('A tempo: 30 secondi per mossa') },
      { value: 'turn60', label: msg('A tempo: 60 secondi per mossa') },
      { value: 'clock5', label: msg('A tempo: 5 minuti a testa') },
      { value: 'clock10', label: msg('A tempo: 10 minuti a testa') },
    ],
  },
];

/** A whole move: the cells visited (start, landings) and the pieces captured, in order. */
export interface DamaPlay {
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
export interface DamaRules {
  capture: DamaCapture;
  /** Men can capture kings too (not in the Italian rules). */
  menTakeKings: boolean;
}

export type DamaMove = { path: number[] } | { draw: 'offer' | 'accept' | 'decline' };

export interface DamaState {
  /** [white, black]: white starts. */
  players: PlayerId[];
  capture: DamaCapture;
  menTakeKings: boolean;
  timer: DamaTimer;
  board: DamaCell[];
  turn: DamaSide;
  /** Moves played, by both. */
  moves: number;
  /** The last move, with the pieces it captured (to show them leaving). */
  last: { path: number[]; captured: number[]; taken: DamaPiece[]; promoted: boolean } | null;
  /** The last move was played by itself, because time ran out. */
  auto: boolean;
  /** Moves in a row with no captures and no man moved. */
  quiet: number;
  /** Positions since the last capture or man move (they can't come back after one). */
  seen: string[];
  /** Side that offered a draw, still waiting for an answer. */
  drawOffer: DamaSide | null;
  /** Move count of the last offer of each side: one offer per turn. */
  offeredAt: [number, number];
  /** Indices of the winners when the game is over (empty = draw). */
  winners: DamaSide[] | null;
  end: DamaEnd | null;
  /** Time left on each clock (ms) when the current turn started ("clock" timers). */
  clocks: [number, number] | null;
  turnStart: number;
  /** When the current move times out (ms since the epoch). */
  deadline: number | null;
}

export const damaRow = (cell: number) => Math.floor(cell / DAMA_SIZE);
export const damaCol = (cell: number) => cell % DAMA_SIZE;
export const damaDark = (cell: number) => (damaRow(cell) + damaCol(cell)) % 2 === 1;
export const damaSide = (p: DamaPiece): DamaSide => (p === 'w' || p === 'W' ? 0 : 1);
export const damaIsKing = (p: DamaPiece) => p === 'W' || p === 'B';

/** 12 men each on the dark cells of the three nearest rows. */
export function damaStartBoard(): DamaCell[] {
  return Array.from({ length: DAMA_SIZE * DAMA_SIZE }, (_, i) =>
    !damaDark(i) ? null : damaRow(i) < 3 ? 'w' : damaRow(i) > 4 ? 'b' : null,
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
  const r = damaRow(cell) + dr * k;
  const c = damaCol(cell) + dc * k;
  return r < 0 || r >= DAMA_SIZE || c < 0 || c >= DAMA_SIZE ? null : r * DAMA_SIZE + c;
}

const dirsOf = (p: DamaPiece) => (damaIsKing(p) ? DIRS : damaSide(p) === 0 ? DIRS.slice(0, 2) : DIRS.slice(2));
const lastRow = (side: DamaSide) => (side === 0 ? DAMA_SIZE - 1 : 0);

/**
 * Every capture sequence of the piece on `from`, followed to the end: a
 * piece can't be jumped twice and is removed only at the end of the move;
 * a man can't capture kings (unless `menTakeKings`), and stops when it
 * reaches the last row.
 */
function captures(board: DamaCell[], from: number, menTakeKings: boolean): DamaPlay[] {
  const piece = board[from]!;
  const side = damaSide(piece);
  const king = damaIsKing(piece);
  const out: DamaPlay[] = [];
  const walk = (at: number, path: number[], captured: number[], kings: boolean[]) => {
    let more = false;
    const stopped = !king && damaRow(at) === lastRow(side) && captured.length > 0;
    if (!stopped) {
      for (const [dr, dc] of dirsOf(piece)) {
        const over = step(at, dr, dc);
        const land = step(at, dr, dc, 2);
        if (over === null || land === null || captured.includes(over)) continue;
        const target = board[over];
        if (!target || damaSide(target) === side || (!king && !menTakeKings && damaIsKing(target))) continue;
        // The start cell is empty once the piece has left it.
        if (board[land] !== null && land !== from) continue;
        more = true;
        walk(land, [...path, land], [...captured, over], [...kings, damaIsKing(target)]);
      }
    }
    if (!more && captured.length) {
      out.push({ path, captured, kings, byKing: king, promotes: !king && damaRow(at) === lastRow(side) });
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
function priority(a: DamaPlay, b: DamaPlay): number {
  if (a.captured.length !== b.captured.length) return a.captured.length - b.captured.length;
  if (a.byKing !== b.byKing) return a.byKing ? 1 : -1;
  const ka = a.kings.filter(Boolean).length;
  const kb = b.kings.filter(Boolean).length;
  if (ka !== kb) return ka - kb;
  for (let i = 0; i < a.kings.length; i++) if (a.kings[i] !== b.kings[i]) return a.kings[i] ? 1 : -1;
  return 0;
}

/** The legal moves of `side`. With forced captures only the captures with the highest priority. */
export function damaMoves(board: DamaCell[], side: DamaSide, { capture, menTakeKings }: DamaRules): DamaPlay[] {
  const takes: DamaPlay[] = [];
  const slides: DamaPlay[] = [];
  for (let from = 0; from < board.length; from++) {
    const piece = board[from];
    if (!piece || damaSide(piece) !== side) continue;
    takes.push(...captures(board, from, menTakeKings));
    for (const [dr, dc] of dirsOf(piece)) {
      const to = step(from, dr, dc);
      if (to === null || board[to] !== null) continue;
      const king = damaIsKing(piece);
      slides.push({
        path: [from, to],
        captured: [],
        kings: [],
        byKing: king,
        promotes: !king && damaRow(to) === lastRow(side),
      });
    }
  }
  if (capture === 'free') return [...takes, ...slides];
  if (!takes.length) return slides;
  const best = takes.reduce((b, m) => (priority(m, b) > 0 ? m : b));
  return takes.filter((m) => priority(m, best) === 0);
}

/** The board after a legal move. */
export function damaApply(board: DamaCell[], play: Pick<DamaPlay, 'path' | 'captured' | 'promotes'>): DamaCell[] {
  const next = board.slice();
  const from = play.path[0];
  const to = play.path[play.path.length - 1];
  const piece = next[from]!;
  next[from] = null;
  for (const c of play.captured) next[c] = null;
  next[to] = play.promotes ? (damaSide(piece) === 0 ? 'W' : 'B') : piece;
  return next;
}

const samePath = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

const positionKey = (board: DamaCell[], turn: DamaSide) => board.map((c) => c ?? '.').join('') + turn;

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

function deadlineFor(timer: DamaTimer, clocks: [number, number] | null, turn: DamaSide, now: number): number | null {
  if (timer === 'turn30' || timer === 'turn60') return now + DAMA_TURN_SECONDS[timer] * 1000;
  return clocks ? now + clocks[turn] : null;
}

const spend = (s: DamaState, now: number) =>
  s.clocks &&
  (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - (now - s.turnStart)) : ms)) as [number, number]);

/** Plays a move already checked. */
function play(s: DamaState, move: DamaPlay, now: number, auto: boolean): DamaState {
  const board = damaApply(s.board, move);
  const turn = (1 - s.turn) as DamaSide;
  const man = !damaIsKing(s.board[move.path[0]]!);
  const reset = man || move.captured.length > 0;
  const quiet = reset ? 0 : s.quiet + 1;
  const key = positionKey(board, turn);
  const seen = reset ? [key] : [...s.seen, key];
  let winners: DamaSide[] | null = null;
  let end: DamaEnd | null = null;
  if (!damaMoves(board, turn, s).length) {
    // No pieces left, or all blocked: who can't move loses.
    winners = [s.turn];
    end = board.some((c) => c && damaSide(c) === turn) ? 'blocked' : 'pieces';
  } else if (seen.filter((k) => k === key).length >= DAMA_REPETITIONS) {
    winners = [];
    end = 'repetition';
  } else if (quiet >= DAMA_QUIET_MOVES * 2) {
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

const fail = (error: string): MoveCheck<DamaMove> => ({ ok: false, error });

export const dama: TurnBasedGame<DamaState, DamaMove> = {
  id: 'dama',
  minPlayers: 2,
  maxPlayers: 2,
  options: DAMA_OPTIONS,

  setup(players, options?: GameOptions) {
    const capture = pick<DamaCapture>(options?.capture, ['forced', 'free'], 'forced');
    const timer = pick<DamaTimer>(options?.timer, ['none', 'turn30', 'turn60', 'clock5', 'clock10'], 'none');
    const clockMs = timer === 'clock5' || timer === 'clock10' ? DAMA_CLOCK_MINUTES[timer] * 60_000 : null;
    const clocks: [number, number] | null = clockMs === null ? null : [clockMs, clockMs];
    const board = damaStartBoard();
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
    if (s.winners) return fail(msg('La partita è finita'));
    const side = s.players.indexOf(player);
    if (side < 0) return fail(msg('Non sei in questa partita'));
    // The clock ran out but the server hasn't applied it yet (its timer can be a few ms late).
    if (s.clocks && s.deadline !== null && Date.now() > s.deadline) return fail(msg('Tempo scaduto'));
    const raw = typeof move === 'object' && move !== null ? (move as Record<string, unknown>) : {};
    if ('draw' in raw) {
      const draw = raw.draw;
      if (draw === 'offer') {
        if (side !== s.turn) return fail(msg('Non è il tuo turno'));
        if (s.drawOffer !== null || s.offeredAt[side] === s.moves) return fail(msg('Hai già proposto la patta'));
        return { ok: true, move: { draw } };
      }
      if (draw === 'accept' || draw === 'decline') {
        if (s.drawOffer === null || s.drawOffer === side) return fail(msg('Nessuna proposta di patta'));
        return { ok: true, move: { draw } };
      }
      return fail(msg('Mossa non valida'));
    }
    if (side !== s.turn) return fail(msg('Non è il tuo turno'));
    const path = raw.path;
    if (
      !Array.isArray(path) ||
      path.length < 2 ||
      path.length > 13 ||
      !path.every((c) => Number.isInteger(c) && c >= 0 && c < 64)
    ) {
      return fail(msg('Mossa non valida'));
    }
    const legal = damaMoves(s.board, s.turn, s);
    const found = legal.find((m) => samePath(m.path, path as number[]));
    if (found) return { ok: true, move: { path: found.path } };
    // A capture skipped, or a weaker one, when captures are forced.
    if (s.capture === 'forced' && legal[0]?.captured.length)
      return fail(msg('Devi prendere secondo le regole di presa'));
    return fail(msg('Mossa non valida'));
  },

  applyMove(s, move, player) {
    if ('draw' in move) {
      const side = s.players.indexOf(player) as DamaSide;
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
    const found = damaMoves(s.board, s.turn, s).find((m) => samePath(m.path, move.path))!;
    return play(s, found, Date.now(), false);
  },

  result: (s): GameResult | null => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s) => damaView(s),

  deadline: (s) => (s.winners ? null : s.deadline),

  expire(s, now) {
    if (s.winners || s.deadline === null || s.deadline > now) return s;
    if (s.clocks) {
      // Out of time on the clock: the opponent wins.
      const clocks = s.clocks.map((ms, i) => (i === s.turn ? 0 : ms)) as [number, number];
      return {
        ...s,
        clocks,
        winners: [(1 - s.turn) as DamaSide],
        end: 'time',
        drawOffer: null,
        deadline: null,
        turnStart: now,
      };
    }
    // Out of time for the move: a legal one is played at random.
    const legal = damaMoves(s.board, s.turn, s);
    return play(s, legal[Math.floor(Math.random() * legal.length)], now, true);
  },
};

export interface DamaView extends Omit<DamaState, 'seen'> {
  /** Time left on each clock right now (ms). */
  clockLeft: [number, number] | null;
  /** Time left for the current move ("turn" timers, ms). */
  turnLeft: number | null;
}

/** The state with the time left, as of `now` (the positions seen aren't needed). */
export function damaView(s: DamaState, now = Date.now()): DamaView {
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
export function damaEvaluate(board: DamaCell[], side: DamaSide): number {
  let score = 0;
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (!p) continue;
    const mine = damaSide(p) === side ? 1 : -1;
    const r = damaRow(i);
    const c = damaCol(i);
    let v: number;
    if (damaIsKing(p)) v = KING + (3.5 - Math.abs(c - 3.5)) * 2 + (3.5 - Math.abs(r - 3.5)) * 2;
    else {
      const ahead = damaSide(p) === 0 ? r : 7 - r;
      // Forward, toward promotion; the back row kept guards against enemy kings.
      v = MAN + ahead * 4 + (ahead === 0 ? 6 : 0) + (c > 0 && c < 7 ? 2 : 0);
    }
    score += mine * v;
  }
  return score;
}

function negamax(
  board: DamaCell[],
  side: DamaSide,
  rules: DamaRules,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
): number {
  const moves = damaMoves(board, side, rules);
  if (!moves.length) return ply - WIN;
  if (depth <= 0) return damaEvaluate(board, side);
  // Captures first: they make the pruning faster.
  moves.sort((a, b) => b.captured.length - a.captured.length);
  let best = -Infinity;
  for (const m of moves) {
    const score = -negamax(damaApply(board, m), (1 - side) as DamaSide, rules, depth - 1, ply + 1, -beta, -alpha);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Computer move: looks `depth` moves ahead; `mistakeRate` = probability of playing at random. */
export function damaCpuMove(
  s: Pick<DamaState, 'board' | 'turn' | 'capture' | 'menTakeKings'>,
  depth = 4,
  mistakeRate = 0,
): number[] {
  const legal = damaMoves(s.board, s.turn, s);
  if (Math.random() < mistakeRate) return legal[Math.floor(Math.random() * legal.length)].path;
  let best = -Infinity;
  let options: DamaPlay[] = [];
  for (const m of legal) {
    const score = -negamax(damaApply(s.board, m), (1 - s.turn) as DamaSide, s, depth - 1, 1, -Infinity, Infinity);
    if (score > best) {
      best = score;
      options = [m];
    } else if (score === best) options.push(m);
  }
  return options[Math.floor(Math.random() * options.length)].path;
}

/** The computer accepts a draw when it isn't ahead. */
export const damaCpuAcceptsDraw = (s: Pick<DamaState, 'board'>, side: DamaSide) => damaEvaluate(s.board, side) <= 0;
