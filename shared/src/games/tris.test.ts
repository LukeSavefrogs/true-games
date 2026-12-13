import { describe, expect, it } from 'vitest';
import { findWin, tris, trisCpuMove, type Cell, type TrisState } from './tris';

const play = (s: TrisState, ...cells: number[]) =>
  cells.reduce((st, cell) => {
    const check = tris.checkMove(st, { cell }, tris.currentPlayer(st)!);
    if (!check.ok) throw new Error(check.error);
    return tris.applyMove(st, check.move, tris.currentPlayer(st)!);
  }, s);

const board = (cells: string): Cell[] => [...cells].map((c) => (c === 'x' ? 0 : c === 'o' ? 1 : null));

describe('tris', () => {
  const start = tris.setup(['a', 'b']);

  it('starts with an empty board and X to move', () => {
    expect(start.board.every((c) => c === null)).toBe(true);
    expect(tris.currentPlayer(start)).toBe('a');
    expect(tris.result(start)).toBeNull();
  });

  it('rejects invalid moves', () => {
    expect(tris.checkMove(start, { cell: 0 }, 'b')).toEqual({ ok: false, error: 'Non è il tuo turno' });
    for (const move of [{ cell: 9 }, { cell: -1 }, { cell: 1.5 }, { cell: '1' }, {}, null, 4]) {
      expect(tris.checkMove(start, move, 'a')).toEqual({ ok: false, error: 'Mossa non valida' });
    }
    expect(tris.checkMove(play(start, 4), { cell: 4 }, 'b')).toEqual({ ok: false, error: 'Casella già occupata' });
  });

  it('detects a win', () => {
    const s = play(start, 0, 3, 1, 4, 2);
    expect(s.winLine).toEqual([0, 1, 2]);
    expect(tris.result(s)).toEqual({ winners: ['a'] });
    expect(tris.currentPlayer(s)).toBeNull();
    expect(tris.checkMove(s, { cell: 5 }, 'b')).toEqual({ ok: false, error: 'La partita è finita' });
  });

  it('detects a draw', () => {
    const s = play(start, 0, 1, 2, 4, 3, 5, 7, 6, 8);
    expect(tris.result(s)).toEqual({ winners: [] });
  });

  it('finds diagonals', () => {
    expect(findWin(board('o.x.x.x.o'))).toEqual({ mark: 0, line: [2, 4, 6] });
    expect(findWin(board('xo.ox....'))).toBeNull();
  });
});

describe('tris CPU', () => {
  it('wins when it can', () => {
    expect(trisCpuMove(board('xx.oo....'), 0)).toBe(2);
    expect(trisCpuMove(board('xx.oo....'), 1)).toBe(5);
  });

  it('blocks the opponent', () => {
    expect(trisCpuMove(board('xx..o....'), 1)).toBe(2);
  });

  it('never loses against itself', () => {
    for (let i = 0; i < 10; i++) {
      let s = tris.setup(['a', 'b']);
      while (!tris.result(s)) s = tris.applyMove(s, { cell: trisCpuMove(s.board, s.turn) }, tris.currentPlayer(s)!);
      expect(tris.result(s)).toEqual({ winners: [] });
    }
  });
});
