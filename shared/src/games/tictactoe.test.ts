import { describe, expect, it } from 'vitest';
import { findWin, tictactoe, ticTacToeCpuMove, type Cell, type TicTacToeState } from './tictactoe';

const play = (s: TicTacToeState, ...cells: number[]) =>
  cells.reduce((st, cell) => {
    const check = tictactoe.checkMove(st, { cell }, tictactoe.currentPlayer(st)!);
    if (!check.ok) throw new Error(check.error);
    return tictactoe.applyMove(st, check.move, tictactoe.currentPlayer(st)!);
  }, s);

const board = (cells: string): Cell[] => [...cells].map((c) => (c === 'x' ? 0 : c === 'o' ? 1 : null));

describe('tictactoe', () => {
  const start = tictactoe.setup(['a', 'b']);

  it('starts with an empty board and X to move', () => {
    expect(start.board.every((c) => c === null)).toBe(true);
    expect(tictactoe.currentPlayer(start)).toBe('a');
    expect(tictactoe.result(start)).toBeNull();
  });

  it('rejects invalid moves', () => {
    expect(tictactoe.checkMove(start, { cell: 0 }, 'b')).toEqual({ ok: false, error: 'Non è il tuo turno' });
    for (const move of [{ cell: 9 }, { cell: -1 }, { cell: 1.5 }, { cell: '1' }, {}, null, 4]) {
      expect(tictactoe.checkMove(start, move, 'a')).toEqual({ ok: false, error: 'Mossa non valida' });
    }
    expect(tictactoe.checkMove(play(start, 4), { cell: 4 }, 'b')).toEqual({ ok: false, error: 'Casella già occupata' });
  });

  it('detects a win', () => {
    const s = play(start, 0, 3, 1, 4, 2);
    expect(s.winLine).toEqual([0, 1, 2]);
    expect(tictactoe.result(s)).toEqual({ winners: ['a'] });
    expect(tictactoe.currentPlayer(s)).toBeNull();
    expect(tictactoe.checkMove(s, { cell: 5 }, 'b')).toEqual({ ok: false, error: 'La partita è finita' });
  });

  it('detects a draw', () => {
    const s = play(start, 0, 1, 2, 4, 3, 5, 7, 6, 8);
    expect(tictactoe.result(s)).toEqual({ winners: [] });
  });

  it('finds diagonals', () => {
    expect(findWin(board('o.x.x.x.o'))).toEqual({ mark: 0, line: [2, 4, 6] });
    expect(findWin(board('xo.ox....'))).toBeNull();
  });
});

describe('tictactoe CPU', () => {
  it('wins when it can', () => {
    expect(ticTacToeCpuMove(board('xx.oo....'), 0)).toBe(2);
    expect(ticTacToeCpuMove(board('xx.oo....'), 1)).toBe(5);
  });

  it('blocks the opponent', () => {
    expect(ticTacToeCpuMove(board('xx..o....'), 1)).toBe(2);
  });

  it('never loses against itself', () => {
    for (let i = 0; i < 10; i++) {
      let s = tictactoe.setup(['a', 'b']);
      while (!tictactoe.result(s))
        s = tictactoe.applyMove(s, { cell: ticTacToeCpuMove(s.board, s.turn) }, tictactoe.currentPlayer(s)!);
      expect(tictactoe.result(s)).toEqual({ winners: [] });
    }
  });
});
