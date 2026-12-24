import { describe, expect, it, vi } from 'vitest';
import { cleanOptions } from '../game';
import {
  checkers,
  checkersCpuMove,
  checkersDark,
  checkersMoves,
  checkersStartBoard,
  checkersView,
  CHECKERS_CLOCK_MINUTES,
  CHECKERS_OPTIONS,
  CHECKERS_QUIET_MOVES,
  CHECKERS_TURN_SECONDS,
  type CheckersCell,
  type CheckersMove,
  type CheckersState,
} from './checkers';

const setup = (options: Record<string, string | boolean> = {}) =>
  checkers.setup(['a', 'b'], cleanOptions(CHECKERS_OPTIONS, options));

/** Cell from its name: column a–h from the left, row 1–8 from white's side. */
const sq = (name: string) => (Number(name[1]) - 1) * 8 + name.charCodeAt(0) - 97;
const path = (...names: string[]) => names.map(sq);

/** Board with the given pieces: w/b men, W/B kings, by cell name (dark cells only). */
function board(pieces: Record<string, CheckersCell>): CheckersCell[] {
  const cells = Array<CheckersCell>(64).fill(null);
  for (const [name, piece] of Object.entries(pieces)) {
    if (!checkersDark(sq(name))) throw new Error(`light cell ${name}`);
    cells[sq(name)] = piece;
  }
  return cells;
}

const withBoard = (
  pieces: Record<string, CheckersCell>,
  turn: 0 | 1 = 0,
  options: Record<string, string | boolean> = {},
): CheckersState => ({
  ...setup(options),
  board: board(pieces),
  turn,
});

function move(s: CheckersState, m: CheckersMove, player = s.players[s.turn]): CheckersState {
  const check = checkers.checkMove(s, m, player);
  if (!check.ok) throw new Error(check.error);
  return checkers.applyMove(s, check.move, player);
}

const paths = (s: CheckersState) => checkersMoves(s.board, s.turn, s).map((m) => m.path);

describe('checkers', () => {
  it('labels the options with the right numbers', () => {
    const labels = CHECKERS_OPTIONS.flatMap((o) => o.choices ?? [])
      .map((c) => c.label)
      .join(' ');
    for (const n of [...Object.values(CHECKERS_TURN_SECONDS), ...Object.values(CHECKERS_CLOCK_MINUTES)])
      expect(labels).toContain(String(n));
  });

  it('starts with 12 men each on the dark cells, a dark cell bottom right', () => {
    const b = checkersStartBoard();
    expect(b.filter((c) => c === 'w')).toHaveLength(12);
    expect(b.filter((c) => c === 'b')).toHaveLength(12);
    expect(b[sq('h1')]).toBe('w');
    expect(b[sq('a1')]).toBeNull();
    expect(b[sq('a8')]).toBe('b');
    const s = setup();
    expect(checkers.currentPlayer(s)).toBe('a');
    expect(paths(s)).toHaveLength(7);
  });

  it('moves men only forward, kings in every direction one cell', () => {
    const p = paths(withBoard({ f3: 'w', d5: 'W' })).map((x) => x.join('-'));
    expect(p).toContain(path('f3', 'g4').join('-'));
    expect(p).toContain(path('f3', 'e4').join('-'));
    expect(p).not.toContain(path('f3', 'g2').join('-'));
    // The king: four directions, one cell.
    expect(p.filter((x) => x.startsWith(`${sq('d5')}-`))).toHaveLength(4);
    expect(p).not.toContain(path('d5', 'f7').join('-'));
  });

  it('forces a capture when there is one', () => {
    const s = withBoard({ f3: 'w', e4: 'b', c2: 'w' });
    expect(paths(s)).toEqual([path('f3', 'd5')]);
    expect(() => move(s, { path: path('c2', 'd3') })).toThrow('You must capture');
    const after = move(s, { path: path('f3', 'd5') });
    expect(after.board[sq('e4')]).toBeNull();
    expect(after.board[sq('d5')]).toBe('w');
    expect(after.last?.captured).toEqual([sq('e4')]);
  });

  it('lets you skip the capture with the optional rule', () => {
    const s = withBoard({ f3: 'w', e4: 'b', c2: 'w' }, 0, { capture: 'free' });
    expect(move(s, { path: path('c2', 'd3') }).board[sq('e4')]).toBe('b');
    expect(paths(s)).toContainEqual(path('f3', 'd5'));
  });

  it("doesn't let a man capture a king", () => {
    const s = withBoard({ f3: 'w', e4: 'B' });
    expect(paths(s).every((p) => p.length === 2)).toBe(true);
  });

  it('lets men capture kings with the variant', () => {
    const s = withBoard({ f3: 'w', e4: 'B' }, 0, { menTakeKings: true });
    expect(paths(s)).toEqual([path('f3', 'd5')]);
    expect(move(s, { path: path('f3', 'd5') }).end).toBe('pieces');
  });

  it('chains the captures and picks the one taking the most pieces', () => {
    // f3 takes e4 and c6; h3 could take only g4.
    const s = withBoard({ f3: 'w', e4: 'b', c6: 'b', h3: 'w', g4: 'b' });
    expect(paths(s)).toEqual([path('f3', 'd5', 'b7')]);
    const after = move(s, { path: path('f3', 'd5', 'b7') });
    expect(after.board.filter((c) => c === 'b')).toHaveLength(1);
  });

  it('prefers capturing with a king, then the most kings, then a king first', () => {
    // Equal number: the king must capture.
    expect(paths(withBoard({ b3: 'w', c4: 'b', h3: 'W', g4: 'b' }))).toEqual([path('h3', 'f5')]);
    // Both kings capture one piece: the one taking a king.
    expect(paths(withBoard({ b3: 'W', c4: 'B', h3: 'W', g4: 'b' }))).toEqual([path('b3', 'd5')]);
    // Two pieces and one king each: the one meeting the king first.
    expect(paths(withBoard({ b3: 'W', c4: 'B', c6: 'b', h3: 'W', g4: 'b', g6: 'B' }))).toEqual([
      path('b3', 'd5', 'b7'),
    ]);
  });

  it('stops a man when it is crowned during a capture', () => {
    const after = move(withBoard({ g6: 'w', f7: 'b', d7: 'b' }), { path: path('g6', 'e8') });
    expect(after.board[sq('e8')]).toBe('W');
    expect(after.board[sq('d7')]).toBe('b');
    expect(after.last?.promoted).toBe(true);
  });

  it('crowns a man on the last row', () => {
    expect(move(withBoard({ f7: 'w', a2: 'b' }), { path: path('f7', 'g8') }).board[sq('g8')]).toBe('W');
  });

  it('wins when the opponent has no pieces or no moves', () => {
    let s = move(withBoard({ f3: 'w', e4: 'b' }), { path: path('f3', 'd5') });
    expect(checkers.result(s)).toEqual({ winners: ['a'] });
    expect(s.end).toBe('pieces');
    // Black blocked in the corner.
    s = move(withBoard({ a8: 'b', b7: 'w', c6: 'w', h1: 'w' }), { path: path('h1', 'g2') });
    expect(s.end).toBe('blocked');
    expect(checkers.result(s)).toEqual({ winners: ['a'] });
  });

  it('draws on repetition and after many quiet moves', () => {
    let s: CheckersState = { ...withBoard({ h1: 'W', a8: 'B' }), seen: [] };
    const loop = [path('h1', 'g2'), path('a8', 'b7'), path('g2', 'h1'), path('b7', 'a8')];
    for (let i = 0; i < 16 && !s.winners; i++) s = move(s, { path: loop[i % 4] });
    expect(s.end).toBe('repetition');
    expect(checkers.result(s)).toEqual({ winners: [] });
    s = { ...withBoard({ h1: 'W', a8: 'B' }), quiet: CHECKERS_QUIET_MOVES * 2 - 1 };
    expect(move(s, { path: path('h1', 'g2') }).end).toBe('quiet');
  });

  it('handles draw offers', () => {
    let s = setup();
    expect(() => move(s, { draw: 'offer' }, 'b')).toThrow();
    s = move(s, { draw: 'offer' });
    expect(() => move(s, { draw: 'offer' })).toThrow();
    expect(() => move(s, { draw: 'accept' }, 'a')).toThrow();
    // Declined by playing a move.
    s = move(s, { path: path('f3', 'e4') });
    expect(s.drawOffer).toBe(0);
    s = move(s, { path: path('c6', 'd5') });
    expect(s.drawOffer).toBeNull();
    s = move(s, { draw: 'offer' });
    s = move(s, { draw: 'accept' }, 'b');
    expect(checkers.result(s)).toEqual({ winners: [] });
    expect(s.end).toBe('agreement');
  });

  it('plays a random move when the move time runs out, and loses on the clock', () => {
    vi.useFakeTimers({ now: 0 });
    try {
      let s = setup({ timer: 'turn30' });
      expect(checkers.deadline!(s)).toBe(30_000);
      s = checkers.expire!(s, 30_000);
      expect(s.moves).toBe(1);
      expect(s.auto).toBe(true);
      s = setup({ timer: 'clock5' });
      expect(checkersView(s, 1000).clockLeft).toEqual([299_000, 300_000]);
      s = checkers.expire!(s, 300_000);
      expect(checkers.result(s)).toEqual({ winners: ['b'] });
      expect(s.end).toBe('time');
    } finally {
      vi.useRealTimers();
    }
  });

  it('finds a winning capture for the computer', () => {
    const s = withBoard({ f3: 'w', e4: 'b' }, 0, { capture: 'free' });
    expect(checkersCpuMove(s, 2)).toEqual(path('f3', 'd5'));
  });

  it('rejects malformed moves', () => {
    const s = setup();
    for (const m of [null, {}, { path: [1] }, { path: [sq('f3'), 99] }, { path: 'x' }, { draw: 'maybe' }]) {
      expect(checkers.checkMove(s, m, 'a').ok).toBe(false);
    }
    expect(checkers.checkMove(s, { path: path('f3', 'e4') }, 'b').ok).toBe(false);
  });
});
