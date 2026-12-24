import { msg } from '../i18n';
import type { GameResult, MoveCheck, PlayerId, TurnBasedGame } from '../game';
import { randomItem } from '../random';

export type Mark = 0 | 1;
export type Cell = Mark | null;

export interface TicTacToeState {
  players: PlayerId[]; // players[0] = ✕ (starts), players[1] = ◯
  board: Cell[];
  turn: Mark;
  winLine: number[] | null;
}

export interface TicTacToeMove {
  cell: number;
}

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function findWin(board: Cell[]): { mark: Mark; line: number[] } | null {
  for (const line of LINES) {
    const m = board[line[0]];
    if (m !== null && m === board[line[1]] && m === board[line[2]]) return { mark: m, line };
  }
  return null;
}

const fail = (error: string): MoveCheck<TicTacToeMove> => ({ ok: false, error });

export const tictactoe: TurnBasedGame<TicTacToeState, TicTacToeMove> = {
  id: 'tictactoe',
  minPlayers: 2,
  maxPlayers: 2,

  setup: (players) => ({
    players: players.slice(0, 2),
    board: Array<Cell>(9).fill(null),
    turn: 0,
    winLine: null,
  }),

  currentPlayer: (s) => (tictactoe.result(s) ? null : s.players[s.turn]),

  checkMove(s, move, player) {
    if (tictactoe.result(s)) return fail(msg('La partita è finita'));
    if (s.players[s.turn] !== player) return fail(msg('Non è il tuo turno'));
    const cell = typeof move === 'object' && move !== null ? (move as { cell?: unknown }).cell : undefined;
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell > 8) {
      return fail(msg('Mossa non valida'));
    }
    if (s.board[cell] !== null) return fail(msg('Casella già occupata'));
    return { ok: true, move: { cell } };
  },

  applyMove(s, { cell }) {
    const board = s.board.slice();
    board[cell] = s.turn;
    return {
      ...s,
      board,
      turn: (1 - s.turn) as Mark,
      winLine: findWin(board)?.line ?? null,
    };
  },

  result(s): GameResult | null {
    const win = findWin(s.board);
    if (win) return { winners: [s.players[win.mark]] };
    if (s.board.every((c) => c !== null)) return { winners: [] };
    return null;
  },

  participants: (s) => s.players,
};

/** Negamax score: positive if `toMove` wins, rewards quick wins. */
function negamax(board: Cell[], toMove: Mark, depth: number): number {
  const win = findWin(board);
  if (win) return win.mark === toMove ? 10 - depth : depth - 10;
  if (board.every((c) => c !== null)) return 0;
  let best = -Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = toMove;
    best = Math.max(best, -negamax(board, (1 - toMove) as Mark, depth + 1));
    board[i] = null;
  }
  return best;
}

/** Computer move. `mistakeRate` = probability of playing at random. */
export function ticTacToeCpuMove(board: Cell[], me: Mark, mistakeRate = 0): number {
  const free = board.flatMap((c, i) => (c === null ? [i] : []));
  if (Math.random() < mistakeRate) return randomItem(free);
  const work = board.slice();
  const scored = free.map((i) => {
    work[i] = me;
    const score = -negamax(work, (1 - me) as Mark, 1);
    work[i] = null;
    return { i, score };
  });
  const best = Math.max(...scored.map((s) => s.score));
  const options = scored.filter((s) => s.score === best);
  return randomItem(options).i;
}
