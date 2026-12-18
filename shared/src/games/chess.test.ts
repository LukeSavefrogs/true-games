import { describe, expect, it, vi } from 'vitest';
import { cleanOptions } from '../game';
import {
  chess,
  chessCell,
  chessCpuAcceptsDraw,
  chessFromFen,
  chessMoves,
  chessStartBoard,
  chessView,
  CHESS_CLOCK_MINUTES,
  CHESS_OPTIONS,
  type ChessMove,
  type ChessState,
} from './chess';

const opts = (options: Record<string, string | boolean> = {}) => cleanOptions(CHESS_OPTIONS, options);
const setup = (options: Record<string, string | boolean> = {}) => chess.setup(['a', 'b'], opts(options));
const sq = chessCell;
const withFen = (fen: string, options: Record<string, string | boolean> = {}) =>
  chessFromFen(['a', 'b'], fen, opts(options));

function move(s: ChessState, m: ChessMove, player = s.players[s.turn]): ChessState {
  const check = chess.checkMove(s, m, player);
  if (!check.ok) throw new Error(check.error);
  return chess.applyMove(s, check.move, player);
}

const go = (s: ChessState, from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') =>
  move(s, { from: sq(from), to: sq(to), ...(promo ? { promo } : {}) });

const playAll = (s: ChessState, moves: string[][]) => moves.reduce((acc, [f, t]) => go(acc, f, t), s);

describe('chess', () => {
  it('labels the options with the right numbers', () => {
    for (const [id, n] of Object.entries(CHESS_CLOCK_MINUTES)) {
      const label = CHESS_OPTIONS[0].choices!.find((c) => c.value === id)!.label;
      expect(label).toContain(`${n} minut`);
    }
  });

  it('starts from the standard position, white first', () => {
    const b = chessStartBoard();
    expect(b[sq('e1')]).toBe('K');
    expect(b[sq('d8')]).toBe('q');
    expect(b[sq('a2')]).toBe('P');
    expect(b.filter(Boolean)).toHaveLength(32);
    const s = setup();
    expect(chess.currentPlayer(s)).toBe('a');
    expect(chessMoves(s)).toHaveLength(20);
    expect(s.hints).toBe(true);
    expect(setup({ hints: false }).hints).toBe(false);
  });

  it('castles, moving the rook too, and not through check', () => {
    let s = withFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(chessMoves(s).find((m) => m.from === sq('e1') && m.to === sq('g1'))?.castle).toEqual([sq('h1'), sq('f1')]);
    s = go(s, 'e1', 'g1');
    expect(s.board[sq('f1')]).toBe('R');
    expect(s.board[sq('h1')]).toBeNull();
    expect(s.last?.castle).toEqual([sq('h1'), sq('f1')]);
    expect(s.log).toEqual(['O-O']);
    s = go(s, 'e8', 'c8');
    expect(s.board[sq('d8')]).toBe('r');
    expect(s.log[1]).toBe('O-O-O');
    expect(() => go(withFen('5r1k/8/8/8/8/8/8/4K2R w K - 0 1'), 'e1', 'g1')).toThrow();
  });

  it('captures en passant only right after the double step', () => {
    let s = withFen('4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1');
    s = go(s, 'd7', 'd5');
    expect(chessMoves(s).find((m) => m.to === sq('d6'))?.capture).toBe(sq('d5'));
    const after = go(s, 'e5', 'd6');
    expect(after.board[sq('d5')]).toBeNull();
    expect(after.last).toMatchObject({ capture: sq('d5'), taken: 'p' });
    expect(after.log.at(-1)).toBe('exd6');
    s = go(go(s, 'e1', 'e2'), 'e8', 'e7');
    expect(() => go(s, 'e5', 'd6')).toThrow();
  });

  it('asks for the promotion piece and promotes to it', () => {
    const s = withFen('8/4P3/8/8/8/8/k7/4K3 w - - 0 1');
    expect(() => go(s, 'e7', 'e8')).toThrow('promozione');
    const after = go(s, 'e7', 'e8', 'n');
    expect(after.board[sq('e8')]).toBe('N');
    expect(after.last?.promo).toBe('n');
    expect(after.log[0]).toBe('e8=N');
  });

  it('forbids moves leaving the king in check', () => {
    expect(() => go(withFen('4r2k/8/8/8/8/8/4B3/4K3 w - - 0 1'), 'e2', 'd3')).toThrow();
    // In check: only the moves that parry it.
    const s = withFen('4r2k/8/8/8/8/8/8/R3K3 w - - 0 1');
    expect(s.check).toBe(true);
    expect(() => go(s, 'a1', 'a2')).toThrow('scacco');
  });

  it('ends with checkmate and stalemate', () => {
    let s = playAll(setup(), [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['f1', 'c4'],
      ['b8', 'c6'],
      ['d1', 'h5'],
      ['g8', 'f6'],
      ['h5', 'f7'],
    ]);
    expect(s.end).toBe('checkmate');
    expect(chess.result(s)).toEqual({ winners: ['a'] });
    expect(s.log.at(-1)).toBe('Qxf7#');
    expect(chess.currentPlayer(s)).toBeNull();
    s = go(withFen('7k/8/6Q1/8/8/8/8/K7 w - - 0 1'), 'g6', 'f7');
    expect(s.end).toBe('stalemate');
    expect(chess.result(s)).toEqual({ winners: [] });
  });

  it('draws with too little material, on repetition and after fifty quiet moves', () => {
    expect(go(withFen('8/8/4k3/1r6/8/2N5/8/4K3 w - - 0 1'), 'c3', 'b5').end).toBe('material');
    expect(go(withFen('8/8/4k3/8/3r4/2N5/8/4K3 w - - 0 1'), 'c3', 'b5').end).toBeNull();
    const loop = [
      ['a1', 'a2'],
      ['h8', 'g8'],
      ['a2', 'a1'],
      ['g8', 'h8'],
    ];
    let s = withFen('7k/8/8/8/8/8/8/R6K w - - 0 1');
    for (let i = 0; i < 12 && !s.winners; i++) s = go(s, loop[i % 4][0], loop[i % 4][1]);
    expect(s.end).toBe('repetition');
    expect(s.moves).toBe(8);
    expect(go(withFen('7k/8/8/8/8/8/8/R6K w - - 99 80'), 'a1', 'a2').end).toBe('fifty');
  });

  it('handles draw offers and resignation', () => {
    let s = setup();
    expect(() => move(s, { draw: 'offer' }, 'b')).toThrow();
    s = move(s, { draw: 'offer' });
    expect(() => move(s, { draw: 'offer' })).toThrow();
    s = go(s, 'e2', 'e4');
    expect(s.drawOffer).toBe(0);
    s = go(s, 'e7', 'e5');
    expect(s.drawOffer).toBeNull();
    s = move(s, { draw: 'offer' });
    s = move(s, { draw: 'accept' }, 'b');
    expect(s.end).toBe('agreement');
    expect(chess.result(s)).toEqual({ winners: [] });
    const r = move(setup(), { resign: true }, 'b');
    expect(r.end).toBe('resign');
    expect(chess.result(r)).toEqual({ winners: ['a'] });
  });

  it('loses on time, unless the opponent could never mate', () => {
    vi.useFakeTimers({ now: 0 });
    try {
      let s = setup({ timer: 'blitz3' });
      expect(chess.deadline!(s)).toBe(180_000);
      expect(chessView(s, 1000).clockLeft).toEqual([179_000, 180_000]);
      vi.setSystemTime(10_000);
      s = go(s, 'e2', 'e4');
      expect(s.clocks).toEqual([170_000, 180_000]);
      s = chess.expire!(s, 10_000 + 180_000);
      expect(s.end).toBe('time');
      expect(chess.result(s)).toEqual({ winners: ['a'] });
      const flag = (fen: string) => {
        const t = withFen(fen, { timer: 'bullet1' });
        return chess.expire!(t, t.deadline!).end;
      };
      expect(flag('7k/8/8/8/8/8/8/R6K b - - 0 1')).toBe('time');
      // Black has only a pawn, which can still promote and mate.
      expect(flag('7k/7p/8/8/8/8/8/6NK w - - 0 1')).toBe('time');
      // A bare king can't mate: draw.
      expect(flag('7k/8/8/8/8/8/8/6NK w - - 0 1')).toBe('timeDraw');
      // A lone knight can, if the other side's pieces block its king (FIDE 6.9).
      expect(flag('6rk/8/8/8/8/8/8/6NK b - - 0 1')).toBe('time');
    } finally {
      vi.useRealTimers();
    }
  });

  it('lets the computer accept a draw only when not ahead in material', () => {
    const s = withFen('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1');
    expect(chessCpuAcceptsDraw(s, 0)).toBe(true);
    expect(chessCpuAcceptsDraw(s, 1)).toBe(false);
  });

  it('rejects malformed moves', () => {
    const s = setup();
    for (const m of [
      null,
      {},
      { from: 1 },
      { from: sq('e2'), to: 99 },
      { from: sq('e2'), to: sq('e5') },
      { draw: 'maybe' },
      { resign: 1 },
      { from: sq('e2'), to: sq('e4'), promo: 'k' },
    ]) {
      expect(chess.checkMove(s, m, 'a').ok).toBe(false);
    }
    expect(chess.checkMove(s, { from: sq('e2'), to: sq('e4') }, 'b').ok).toBe(false);
    expect(chess.checkMove(s, { from: sq('e2'), to: sq('e4') }, 'z').ok).toBe(false);
  });
});
