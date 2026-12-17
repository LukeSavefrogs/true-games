import type { GameOption, GameOptions, GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { msg } from '../i18n';

export type Disc = 0 | 1;
export type Slot = Disc | null;
export type Forza4Mode = 'classic' | 'big' | 'remove';
export type Forza4Timer = 'none' | 'turn15' | 'turn30' | 'clock3' | 'clock5';

/** Seconds for each move ("turn" timers): a move not made in time is played at random. */
export const FORZA4_TURN_SECONDS: Record<'turn15' | 'turn30', number> = { turn15: 15, turn30: 30 };
/** Minutes on each player's clock ("clock" timers): who runs out of time loses. */
export const FORZA4_CLOCK_MINUTES: Record<'clock3' | 'clock5', number> = { clock3: 3, clock5: 5 };
/** Columns × rows of the big grids. */
export const FORZA4_BIG_SIZES: Record<string, readonly [number, number]> = { '8x7': [8, 7], '9x7': [9, 7] };
export const FORZA4_CLASSIC_SIZE = [7, 6] as const;

// The numbers in the labels are the constants above (checked by the tests).
export const FORZA4_OPTIONS: readonly GameOption[] = [
  {
    id: 'mode',
    label: msg('Modalità'),
    default: 'classic',
    choices: [
      { value: 'classic', label: msg('Classica (7×6)') },
      { value: 'big', label: msg('Griglia grande') },
      { value: 'remove', label: msg('Rimozione riga') },
    ],
  },
  {
    id: 'size',
    label: msg('Dimensioni della griglia'),
    default: '9x7',
    choices: [
      { value: '8x7', label: msg('8 colonne × 7 righe') },
      { value: '9x7', label: msg('9 colonne × 7 righe') },
    ],
    shownIf: (o) => o.mode === 'big',
  },
  {
    id: 'timer',
    label: msg('Tempo'),
    default: 'none',
    choices: [
      { value: 'none', label: msg('Senza limiti') },
      { value: 'turn15', label: msg('A tempo: 15 secondi per mossa') },
      { value: 'turn30', label: msg('A tempo: 30 secondi per mossa') },
      { value: 'clock3', label: msg('A tempo: 3 minuti a testa') },
      { value: 'clock5', label: msg('A tempo: 5 minuti a testa') },
    ],
  },
];

export interface Forza4State {
  players: PlayerId[]; // players[0] starts
  mode: Forza4Mode;
  cols: number;
  rows: number;
  timer: Forza4Timer;
  /** Row-major, row 0 at the bottom: index = row * cols + col. */
  board: Slot[];
  turn: Disc;
  moves: number;
  /** Cell of the last disc placed, null if none (or its row was removed). */
  last: number | null;
  /** Rows (as they were before falling) removed by the last move. */
  removed: number[];
  /** The last move was played by itself, because time ran out. */
  auto: boolean;
  /** Indices of the winners when the game is over (empty = draw). */
  winners: Disc[] | null;
  winLine: number[] | null;
  /** The game ended because a clock ran out. */
  timedOut: boolean;
  /** Time left on each clock (ms) when the current turn started ("clock" timers). */
  clocks: [number, number] | null;
  turnStart: number;
  /** When the current move times out (ms since the epoch). */
  deadline: number | null;
}

export interface Forza4Move {
  col: number;
}

type Grid = { cols: number; rows: number };

/** Lowest free row of a column, -1 if it's full. */
export function forza4FreeRow(board: Slot[], { cols, rows }: Grid, col: number): number {
  for (let r = 0; r < rows; r++) if (board[r * cols + col] === null) return r;
  return -1;
}

const DIRS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
] as const;

/** First line of four (or more) discs of `mark`, as cell indices. */
export function forza4FindLine(board: Slot[], { cols, rows }: Grid, mark: Disc): number[] | null {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (board[r * cols + c] !== mark) continue;
      for (const [dc, dr] of DIRS) {
        // Only from the start of a line, so it's reported whole.
        const pc = c - dc;
        const pr = r - dr;
        if (pc >= 0 && pc < cols && pr >= 0 && pr < rows && board[pr * cols + pc] === mark) continue;
        const line: number[] = [];
        for (let k = 0; ; k++) {
          const cc = c + dc * k;
          const rr = r + dr * k;
          if (cc < 0 || cc >= cols || rr < 0 || rr >= rows || board[rr * cols + cc] !== mark) break;
          line.push(rr * cols + cc);
        }
        if (line.length >= 4) return line;
      }
    }
  }
  return null;
}

/** Removes the full rows: the discs above fall down by as many rows. */
export function forza4RemoveFullRows(board: Slot[], { cols, rows }: Grid): { board: Slot[]; removed: number[] } {
  const removed: number[] = [];
  const kept: Slot[] = [];
  for (let r = 0; r < rows; r++) {
    const row = board.slice(r * cols, (r + 1) * cols);
    if (row.every((x) => x !== null)) removed.push(r);
    else kept.push(...row);
  }
  if (!removed.length) return { board, removed };
  return { board: [...kept, ...Array<Slot>(removed.length * cols).fill(null)], removed };
}

export interface Forza4Drop {
  board: Slot[];
  /** Where the disc ended up, null if its row was removed. */
  cell: number | null;
  removed: number[];
  winner: Disc | null;
  line: number[] | null;
}

/**
 * Drops a disc of `mark` in `col` (not full). With `removeRows`, a full row
 * disappears and the discs above fall. Only the bottom row can fill up (the
 * rows under a full row are full too, so they were already removed) and all
 * the discs fall together: the fall never forms new lines.
 */
export function forza4Drop(board: Slot[], grid: Grid, col: number, mark: Disc, removeRows: boolean): Forza4Drop {
  const row = forza4FreeRow(board, grid, col);
  const placed = board.slice();
  const cell = row * grid.cols + col;
  placed[cell] = mark;
  const line = forza4FindLine(placed, grid, mark);
  if (line || !removeRows) return { board: placed, cell, removed: [], winner: line ? mark : null, line };
  const { board: fallen, removed } = forza4RemoveFullRows(placed, grid);
  return {
    board: fallen,
    cell: removed.includes(row) ? null : cell - removed.filter((r) => r < row).length * grid.cols,
    removed,
    winner: null,
    line: null,
  };
}

/** Moves in "Rimozione riga" before the game ends in a draw: rows could keep disappearing forever. */
export const forza4MoveLimit = ({ cols, rows }: Grid) => cols * rows * 2;

export const forza4Columns = (s: Pick<Forza4State, 'board' | 'cols' | 'rows'>) =>
  Array.from({ length: s.cols }, (_, c) => c).filter((c) => forza4FreeRow(s.board, s, c) >= 0);

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

function deadlineFor(timer: Forza4Timer, clocks: [number, number] | null, turn: Disc, now: number): number | null {
  if (timer === 'turn15' || timer === 'turn30') return now + FORZA4_TURN_SECONDS[timer] * 1000;
  return clocks ? now + clocks[turn] : null;
}

/** Plays a move already checked. */
function play(s: Forza4State, col: number, now: number, auto: boolean): Forza4State {
  const drop = forza4Drop(s.board, s, col, s.turn, s.mode === 'remove');
  const moves = s.moves + 1;
  const clocks =
    s.clocks &&
    (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - (now - s.turnStart)) : ms)) as [number, number]);
  const full = drop.board.every((x) => x !== null);
  const winners: Disc[] | null =
    drop.winner !== null ? [drop.winner] : full || (s.mode === 'remove' && moves >= forza4MoveLimit(s)) ? [] : null;
  const turn = (1 - s.turn) as Disc;
  return {
    ...s,
    board: drop.board,
    turn,
    moves,
    last: drop.cell,
    removed: drop.removed,
    auto,
    winners,
    winLine: drop.line,
    clocks,
    turnStart: now,
    deadline: winners ? null : deadlineFor(s.timer, clocks, turn, now),
  };
}

const fail = (error: string): MoveCheck<Forza4Move> => ({ ok: false, error });

export const forza4: TurnBasedGame<Forza4State, Forza4Move> = {
  id: 'forza4',
  minPlayers: 2,
  maxPlayers: 2,
  options: FORZA4_OPTIONS,

  setup(players, options?: GameOptions) {
    const mode = pick<Forza4Mode>(options?.mode, ['classic', 'big', 'remove'], 'classic');
    const timer = pick<Forza4Timer>(options?.timer, ['none', 'turn15', 'turn30', 'clock3', 'clock5'], 'none');
    const [cols, rows] =
      mode === 'big'
        ? FORZA4_BIG_SIZES[pick(options?.size, Object.keys(FORZA4_BIG_SIZES), '9x7')]
        : FORZA4_CLASSIC_SIZE;
    const clockMs = timer === 'clock3' || timer === 'clock5' ? FORZA4_CLOCK_MINUTES[timer] * 60_000 : null;
    const clocks: [number, number] | null = clockMs === null ? null : [clockMs, clockMs];
    const now = Date.now();
    return {
      players: players.slice(0, 2),
      mode,
      cols,
      rows,
      timer,
      board: Array<Slot>(cols * rows).fill(null),
      turn: 0,
      moves: 0,
      last: null,
      removed: [],
      auto: false,
      winners: null,
      winLine: null,
      timedOut: false,
      clocks,
      turnStart: now,
      deadline: deadlineFor(timer, clocks, 0, now),
    };
  },

  currentPlayer: (s) => (s.winners ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (s.winners) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    // The clock ran out but the server hasn't applied it yet (its timer can be a few ms late).
    if (s.clocks && s.deadline !== null && Date.now() > s.deadline) return fail(msg('Tempo scaduto'));
    const col = typeof move === 'object' && move !== null ? (move as { col?: unknown }).col : undefined;
    if (typeof col !== 'number' || !Number.isInteger(col) || col < 0 || col >= s.cols) {
      return fail(msg('Mossa non valida'));
    }
    if (forza4FreeRow(s.board, s, col) < 0) return fail(msg('Colonna piena'));
    return { ok: true, move: { col } };
  },

  applyMove: (s, { col }) => play(s, col, Date.now(), false),

  result: (s): GameResult | null => (s.winners ? { winners: s.winners.map((i) => s.players[i]) } : null),

  participants: (s) => s.players,

  playerView: (s) => forza4View(s),

  deadline: (s) => (s.winners ? null : s.deadline),

  expire(s, now) {
    if (s.winners || s.deadline === null || s.deadline > now) return s;
    if (s.clocks) {
      // Out of time on the clock: the opponent wins.
      const clocks = s.clocks.map((ms, i) => (i === s.turn ? 0 : ms)) as [number, number];
      return { ...s, clocks, winners: [(1 - s.turn) as Disc], timedOut: true, deadline: null, turnStart: now };
    }
    // Out of time for the move: a disc goes in a random column.
    const free = forza4Columns(s);
    return play(s, free[Math.floor(Math.random() * free.length)], now, true);
  },
};

export interface Forza4View extends Forza4State {
  /** Time left on each clock right now (ms). */
  clockLeft: [number, number] | null;
  /** Time left for the current move ("turn" timers, ms). */
  turnLeft: number | null;
}

/** The state with the time left, as of `now` (everything else is public). */
export function forza4View(s: Forza4State, now = Date.now()): Forza4View {
  const over = s.winners !== null;
  const elapsed = over ? 0 : Math.max(0, now - s.turnStart);
  return {
    ...s,
    clockLeft:
      s.clocks && (s.clocks.map((ms, i) => (i === s.turn ? Math.max(0, ms - elapsed) : ms)) as [number, number]),
    turnLeft: !over && !s.clocks && s.deadline !== null ? Math.max(0, s.deadline - now) : null,
  };
}

/* Computer: negamax with alpha-beta pruning and a heuristic on the windows of four cells. */

const WIN = 1_000_000;

function evaluate(board: Slot[], { cols, rows }: Grid, me: Disc): number {
  let score = 0;
  const center = Math.floor(cols / 2);
  for (let r = 0; r < rows; r++) {
    if (board[r * cols + center] === me) score += 3;
    else if (board[r * cols + center] !== null) score -= 3;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const [dc, dr] of DIRS) {
        const ec = c + dc * 3;
        const er = r + dr * 3;
        if (ec < 0 || ec >= cols || er < 0 || er >= rows) continue;
        let mine = 0;
        let theirs = 0;
        for (let k = 0; k < 4; k++) {
          const x = board[(r + dr * k) * cols + c + dc * k];
          if (x === me) mine++;
          else if (x !== null) theirs++;
        }
        if (theirs === 0) score += mine === 3 ? 6 : mine === 2 ? 2 : 0;
        else if (mine === 0) score -= theirs === 3 ? 8 : theirs === 2 ? 2 : 0;
      }
    }
  }
  return score;
}

/** Columns from the center outwards: good moves first make the pruning faster. */
const order = (cols: number) =>
  Array.from({ length: cols }, (_, i) => i).sort((a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2));

function negamax(
  board: Slot[],
  grid: Grid,
  toMove: Disc,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  remove: boolean,
  cols: number[],
): number {
  const moves = cols.filter((c) => forza4FreeRow(board, grid, c) >= 0);
  if (!moves.length) return 0;
  if (depth === 0) return evaluate(board, grid, toMove);
  let best = -Infinity;
  for (const c of moves) {
    const d = forza4Drop(board, grid, c, toMove, remove);
    const score =
      d.winner === toMove
        ? WIN - ply
        : d.winner !== null
          ? ply - WIN
          : -negamax(d.board, grid, (1 - toMove) as Disc, depth - 1, ply + 1, -beta, -alpha, remove, cols);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Computer move: looks `depth` moves ahead; `mistakeRate` = probability of playing at random. */
export function forza4CpuMove(s: Forza4State, depth = 4, mistakeRate = 0): number {
  const free = forza4Columns(s);
  if (Math.random() < mistakeRate) return free[Math.floor(Math.random() * free.length)];
  const all = order(s.cols);
  const cols = all.filter((c) => free.includes(c));
  const remove = s.mode === 'remove';
  let best = -Infinity;
  let options: number[] = [];
  for (const c of cols) {
    const d = forza4Drop(s.board, s, c, s.turn, remove);
    const score =
      d.winner === s.turn
        ? WIN
        : d.winner !== null
          ? -WIN
          : -negamax(d.board, s, (1 - s.turn) as Disc, depth - 1, 1, -Infinity, Infinity, remove, all);
    if (score > best) {
      best = score;
      options = [c];
    } else if (score === best) options.push(c);
  }
  return options[Math.floor(Math.random() * options.length)];
}
