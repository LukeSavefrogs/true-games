import { describe, expect, it, vi } from 'vitest';
import { cleanOptions } from '../game';
import {
  chess,
  chessAfter,
  chessCpuMove,
  chessInsufficient,
  chessMoves,
  chessStartBoard,
  chessView,
  CHESS_CLOCK_MINUTES,
  CHESS_OPTIONS,
  CHESS_QUIET_MOVES,
  type ChessCell,
  type ChessMove,
  type ChessPosition,
  type ChessState,
} from './chess';

const setup = (options: Record<string, string | boolean> = {}) => chess.setup(['a', 'b'], cleanOptions(CHESS_OPTIONS, options));

/** Cell from its name: file a–h, rank 1–8. */
const sq = (name: string) => (Number(name[1]) - 1) * 8 + name.charCodeAt(0) - 97;

/** Position from FEN (board, side, castling, en passant). */
function fen(text: string): ChessPosition {
  const [rows, side, castling, ep] = text.split(' ');
  const board: ChessCell[] = Array(64).fill(null);
  rows.split('/').forEach((row, i) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else board[(7 - i) * 8 + f++] = ch as ChessCell;
    }
  });
  return { board, turn: side === 'w' ? 0 : 1, castling: castling === '-' ? '' : castling, ep: ep && ep !== '-' ? sq(ep) : null };
}

const withFen = (text: string, options: Record<string, string | boolean> = {}): ChessState => {
  const pos = fen(text);
  return { ...setup(options), ...pos, seen: [], check: false };
};

function move(s: ChessState, m: ChessMove, player = s.players[s.turn]): ChessState {
  const check = chess.checkMove(s, m, player);
  if (!check.ok) throw new Error(check.error);
  return chess.applyMove(s, check.move, player);
}

const go = (s: ChessState, from: string, to: string, promo?: 'q' | 'r' | 'b' | 'n') =>
  move(s, { from: sq(from), to: sq(to), ...(promo ? { promo } : {}) });

function perft(pos: ChessPosition, depth: number): number {
  const moves = chessMoves(pos);
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) n += perft(chessAfter(pos, m), depth - 1);
  return n;
}

describe('chess', () => {
  it('labels the options with the right numbers', () => {
    const labels = CHESS_OPTIONS.flatMap((o) => o.choices ?? []).map((c) => c.label);
    for (const [id, n] of Object.entries(CHESS_CLOCK_MINUTES)) {
      const label = CHESS_OPTIONS[0].choices!.find((c) => c.value === id)!.label;
      expect(label).toContain(`${n} minut`);
    }
    expect(labels).toHaveLength(6);
  });

  it('starts from the standard position, white first', () => {
    const b = chessStartBoard();
    expect(b[sq('e1')]).toBe('K');
    expect(b[sq('d8')]).toBe('q');
    expect(b.filter(Boolean)).toHaveLength(32);
    const s = setup();
    expect(chess.currentPlayer(s)).toBe('a');
    expect(chessMoves(s)).toHaveLength(20);
    expect(s.hints).toBe(true);
    expect(setup({ hints: false }).hints).toBe(false);
  });

  // Move counts of well-known test positions (perft): they check every rule at once.
  it.each([
    ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -', 3, 8902],
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 2, 2039],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', 4, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -', 3, 62379],
  ])('counts the moves of %s', (position, depth, count) => {
    expect(perft(fen(position), depth)).toBe(count);
  });

  it('castles on both sides, and not through check', () => {
    let s = withFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
    s = go(s, 'e1', 'g1');
    expect(s.board[sq('f1')]).toBe('R');
    expect(s.board[sq('h1')]).toBeNull();
    expect(s.castling).toBe('kq');
    expect(s.log).toEqual(['O-O']);
    s = go(s, 'e8', 'c8');
    expect(s.board[sq('d8')]).toBe('r');
    expect(s.log[1]).toBe('O-O-O');
    // A rook on f8 attacks f1: no short castling.
    const blocked = withFen('5r1k/8/8/8/8/8/8/4K2R w K -');
    expect(() => go(blocked, 'e1', 'g1')).toThrow();
  });

  it('captures en passant only right after the double step', () => {
    let s = withFen('4k3/3p4/8/4P3/8/8/8/4K3 b - -');
    s = go(s, 'd7', 'd5');
    expect(s.ep).toBe(sq('d6'));
    const after = go(s, 'e5', 'd6');
    expect(after.board[sq('d5')]).toBeNull();
    expect(after.last?.taken).toBe('p');
    expect(after.log.at(-1)).toBe('exd6');
    // One move later it's gone.
    s = go(go(s, 'e1', 'e2'), 'e8', 'e7');
    expect(() => go(s, 'e5', 'd6')).toThrow();
  });

  it('asks for the promotion piece and promotes to it', () => {
    const s = withFen('8/4P3/8/8/8/8/k7/4K3 w - -');
    expect(() => go(s, 'e7', 'e8')).toThrow('promozione');
    const after = go(s, 'e7', 'e8', 'n');
    expect(after.board[sq('e8')]).toBe('N');
    expect(after.log[0]).toBe('e8=C');
  });

  it('forbids moves leaving the king in check', () => {
    const s = withFen('4r2k/8/8/8/8/8/4B3/4K3 w - -');
    expect(() => go(s, 'e2', 'd3')).toThrow('re resterebbe');
  });

  it('ends with checkmate and stalemate', () => {
    // Scholar's mate.
    let s = setup();
    for (const [f, t] of [['e2', 'e4'], ['e7', 'e5'], ['f1', 'c4'], ['b8', 'c6'], ['d1', 'h5'], ['g8', 'f6'], ['h5', 'f7']]) s = go(s, f, t);
    expect(s.end).toBe('checkmate');
    expect(chess.result(s)).toEqual({ winners: ['a'] });
    expect(s.log.at(-1)).toBe('Dxf7#');
    s = go(withFen('7k/8/6Q1/8/8/8/8/K7 w - -'), 'g6', 'f7');
    expect(s.end).toBe('stalemate');
    expect(chess.result(s)).toEqual({ winners: [] });
  });

  it('draws with too little material', () => {
    expect(chessInsufficient(fen('8/8/4k3/8/8/2B5/8/4K3 w - -').board)).toBe(true);
    expect(chessInsufficient(fen('8/8/4k3/8/8/2N5/8/4K3 w - -').board)).toBe(true);
    expect(chessInsufficient(fen('8/8/4k3/4b3/8/2B5/8/4K3 w - -').board)).toBe(true);
    // Bishops on cells of different colors can still mate.
    expect(chessInsufficient(fen('8/8/4k3/5b2/8/2B5/8/4K3 w - -').board)).toBe(false);
        expect(chessInsufficient(fen('8/8/4k3/8/8/2NN4/8/4K3 w - -').board)).toBe(false);
    expect(chessInsufficient(fen('8/8/4k3/8/8/2R5/8/4K3 w - -').board)).toBe(false);
    // Capturing the last rook leaves king and knight against king.
    expect(go(withFen('8/8/4k3/8/3r4/2N5/8/4K3 w - -'), 'c3', 'b5').end).toBeNull();
    const taken = go(withFen('8/8/4k3/1r6/8/2N5/8/4K3 w - -'), 'c3', 'b5');
    expect(taken.end).toBe('material');
  });

  it('draws on threefold repetition and after fifty quiet moves', () => {
    let s = withFen('7k/8/8/8/8/8/8/R6K w - -');
    s = { ...s, seen: [] };
    const loop = [['a1', 'a2'], ['h8', 'g8'], ['a2', 'a1'], ['g8', 'h8']];
    for (let i = 0; i < 12 && !s.winners; i++) s = go(s, loop[i % 4][0], loop[i % 4][1]);
    expect(s.end).toBe('repetition');
    s = { ...withFen('7k/8/8/8/8/8/8/R6K w - -'), quiet: CHESS_QUIET_MOVES * 2 - 1 };
    expect(go(s, 'a1', 'a2').end).toBe('fifty');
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
    // Either player can resign at any time.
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
      const lone = { ...withFen('7k/8/8/8/8/8/8/R6K b - -', { timer: 'bullet1' }), turnStart: 0, deadline: 60_000 };
      expect(chess.expire!(lone, 60_000).end).toBe('time');
      const bare = { ...withFen('7k/8/8/8/8/8/8/R5NK b - -', { timer: 'bullet1' }), turnStart: 0, deadline: 60_000 };
      expect(chess.expire!(bare, 60_000).end).toBe('time');
      const weak = { ...withFen('7k/7p/8/8/8/8/8/6NK w - -', { timer: 'bullet1' }), turnStart: 0, deadline: 60_000 };
      // White out of time, black has only a pawn... which can still promote and mate.
      expect(chess.expire!(weak, 60_000).end).toBe('time');
      // Black's flag falls, but white has only a knight: draw.
      const none = { ...withFen('7k/8/8/8/8/8/8/6NK b - -', { timer: 'bullet1' }), turnStart: 0, deadline: 60_000 };
      expect(chess.expire!(none, 60_000).end).toBe('timeDraw');
      const lost = { ...withFen('7k/8/8/8/8/8/8/6NK w - -', { timer: 'bullet1' }), turnStart: 0, deadline: 60_000 };
      // White's flag falls, but black has a bare king: draw.
      expect(chess.expire!(lost, 60_000).end).toBe('timeDraw');
    } finally {
      vi.useRealTimers();
    }
  });

  it('finds mate in one and wins material for the computer', () => {
    const mate = fen('6k1/5ppp/8/8/8/8/8/R5K1 w - -');
    expect(chessCpuMove(mate, { depth: 2, ms: 5000, mistakes: 0 })).toEqual({ from: sq('a1'), to: sq('a8') });
    const hanging = fen('4k3/8/8/3q4/8/8/8/3RK3 w - -');
    expect(chessCpuMove(hanging, { depth: 2, ms: 5000, mistakes: 0 })).toEqual({ from: sq('d1'), to: sq('d5') });
  });

  it('rejects malformed moves', () => {
    const s = setup();
    for (const m of [null, {}, { from: 1 }, { from: sq('e2'), to: 99 }, { from: sq('e2'), to: sq('e5') }, { draw: 'maybe' }, { resign: 1 }, { from: sq('e2'), to: sq('e4'), promo: 'k' }]) {
      expect(chess.checkMove(s, m, 'a').ok).toBe(false);
    }
    expect(chess.checkMove(s, { from: sq('e2'), to: sq('e4') }, 'b').ok).toBe(false);
    expect(chess.checkMove(s, { from: sq('e2'), to: sq('e4') }, 'z').ok).toBe(false);
  });
});
