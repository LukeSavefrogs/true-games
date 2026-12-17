import { describe, expect, it, vi } from 'vitest';
import { cleanOptions } from '../game';
import {
  forza4,
  forza4CpuMove,
  forza4Drop,
  forza4FindLine,
  forza4MoveLimit,
  forza4RemoveFullRows,
  forza4View,
  FORZA4_BIG_SIZES,
  FORZA4_CLOCK_MINUTES,
  FORZA4_OPTIONS,
  FORZA4_TURN_SECONDS,
  type Forza4State,
  type Slot,
} from './forza4';

const play = (s: Forza4State, ...cols: number[]) =>
  cols.reduce((st, col) => {
    const player = forza4.currentPlayer(st)!;
    const check = forza4.checkMove(st, { col }, player);
    if (!check.ok) throw new Error(check.error);
    return forza4.applyMove(st, check.move, player);
  }, s);

const setup = (options: Record<string, string> = {}) => forza4.setup(['a', 'b'], cleanOptions(FORZA4_OPTIONS, options));

/** Board from rows written top to bottom: x = 0, o = 1, . = empty. */
const board = (...rows: string[]): Slot[] =>
  rows
    .slice()
    .reverse()
    .flatMap((r) => [...r].map((c) => (c === 'x' ? 0 : c === 'o' ? 1 : null)));

describe('forza4', () => {
  it('starts with an empty 7×6 grid by default', () => {
    const s = setup();
    expect([s.cols, s.rows, s.mode, s.timer]).toEqual([7, 6, 'classic', 'none']);
    expect(s.board).toHaveLength(42);
    expect(forza4.currentPlayer(s)).toBe('a');
    expect(forza4.deadline!(s)).toBeNull();
  });

  it('uses the big grid sizes', () => {
    expect([setup({ mode: 'big' }).cols, setup({ mode: 'big' }).rows]).toEqual([9, 7]);
    expect([setup({ mode: 'big', size: '8x7' }).cols, setup({ mode: 'big', size: '8x7' }).rows]).toEqual([8, 7]);
    // The size only counts for the big grid.
    expect(setup({ size: '8x7' }).cols).toBe(7);
  });

  it('labels the options with the right numbers', () => {
    const label = (id: string, value: string) =>
      FORZA4_OPTIONS.find((o) => o.id === id)!.choices!.find((c) => c.value === value)!.label;
    for (const [value, [c, r]] of Object.entries(FORZA4_BIG_SIZES)) {
      expect(label('size', value)).toBe(`${c} colonne × ${r} righe`);
    }
    expect(label('timer', 'turn15')).toContain(`${FORZA4_TURN_SECONDS.turn15} secondi`);
    expect(label('timer', 'turn30')).toContain(`${FORZA4_TURN_SECONDS.turn30} secondi`);
    expect(label('timer', 'clock3')).toContain(`${FORZA4_CLOCK_MINUTES.clock3} minuti`);
    expect(label('timer', 'clock5')).toContain(`${FORZA4_CLOCK_MINUTES.clock5} minuti`);
  });

  it('drops discs to the bottom of the column', () => {
    const s = play(setup(), 3, 3);
    expect(s.board[3]).toBe(0);
    expect(s.board[7 + 3]).toBe(1);
    expect(s.last).toBe(10);
  });

  it('rejects invalid moves', () => {
    const s = setup();
    expect(forza4.checkMove(s, { col: 0 }, 'b')).toEqual({ ok: false, error: 'Non è il tuo turno' });
    for (const move of [{ col: 7 }, { col: -1 }, { col: 1.5 }, { col: '1' }, {}, null, 3]) {
      expect(forza4.checkMove(s, move, 'a')).toEqual({ ok: false, error: 'Mossa non valida' });
    }
    const full = play(s, 0, 0, 0, 0, 0, 0);
    expect(forza4.checkMove(full, { col: 0 }, 'a')).toEqual({ ok: false, error: 'Colonna piena' });
  });

  it('detects horizontal, vertical and diagonal wins', () => {
    const h = play(setup(), 0, 0, 1, 1, 2, 2, 3);
    expect(forza4.result(h)).toEqual({ winners: ['a'] });
    expect(h.winLine).toEqual([0, 1, 2, 3]);
    expect(forza4.checkMove(h, { col: 4 }, 'b')).toEqual({ ok: false, error: 'La partita è finita' });

    const v = play(setup(), 0, 1, 0, 1, 0, 1, 6, 1);
    expect(forza4.result(v)).toEqual({ winners: ['b'] });
    expect(v.winLine).toEqual([1, 8, 15, 22]);

    const grid = { cols: 4, rows: 4 };
    expect(forza4FindLine(board('...x', '..xo', '.xoo', 'xooo'), grid, 0)).toEqual([0, 5, 10, 15]);
    expect(forza4FindLine(board('x...', 'ox..', 'oox.', 'ooox'), grid, 0)).toEqual([12, 9, 6, 3]);
    expect(forza4FindLine(board('x...', 'ox..', 'oox.', 'ooo.'), grid, 0)).toBeNull();
  });

  it('reports the whole line when it is longer than four', () => {
    expect(forza4FindLine(board('xxxxx'), { cols: 5, rows: 1 }, 0)).toEqual([0, 1, 2, 3, 4]);
  });

  it('ends in a draw when the grid is full', () => {
    // Columns filled in pairs, shifting every two columns: no line of four.
    const order = [
      0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6,
      6, 6, 6, 6,
    ];
    const s = play(setup(), ...order);
    expect(s.board.every((x) => x !== null)).toBe(true);
    expect(forza4.result(s)).toEqual({ winners: [] });
  });

  describe('row removal', () => {
    it('removes full rows and lets the discs above fall', () => {
      const grid = { cols: 3, rows: 3 };
      const { board: after, removed } = forza4RemoveFullRows(board('x..', 'o..', 'xox'), grid);
      expect(removed).toEqual([0]);
      expect(after).toEqual(board('...', 'x..', 'o..'));
    });

    it('removes the row filled by a move in that mode only', () => {
      const cols = [0, 1, 2, 3, 4, 5, 0, 6];
      // a: 0 2 4 0 · b: 1 3 5 6 → the bottom row is full after the last move.
      const removed = play(setup({ mode: 'remove' }), ...cols);
      expect(removed.removed).toEqual([0]);
      expect(removed.board.slice(0, 7)).toEqual([0, null, null, null, null, null, null]);
      expect(removed.last).toBeNull();
      expect(forza4.result(removed)).toBeNull();

      const classic = play(setup(), ...cols);
      expect(classic.removed).toEqual([]);
      expect(classic.board.slice(0, 7).every((x) => x !== null)).toBe(true);
    });

    it('checks the line before removing the row', () => {
      const grid = { cols: 4, rows: 2 };
      const win = forza4Drop(board('....', 'xxx.'), grid, 3, 0, true);
      expect(win.winner).toBe(0);
      expect(win.removed).toEqual([]);
      expect(win.line).toEqual([0, 1, 2, 3]);

      const fall = forza4Drop(board('x.o.', 'oxx.'), grid, 3, 1, true);
      expect(fall.winner).toBeNull();
      expect(fall.removed).toEqual([0]);
      expect(fall.board).toEqual(board('....', 'x.o.'));
    });

    it('ends in a draw after the move limit', () => {
      let s = setup({ mode: 'remove' });
      s = { ...s, moves: forza4MoveLimit(s) - 1 };
      s = play(s, 0);
      expect(forza4.result(s)).toEqual({ winners: [] });
    });
  });

  describe('timers', () => {
    it('plays a random move when the time for a move runs out', () => {
      vi.useFakeTimers({ now: 1_000_000 });
      const s = setup({ timer: 'turn15' });
      expect(forza4.deadline!(s)).toBe(1_000_000 + 15_000);
      expect(forza4View(s, 1_005_000).turnLeft).toBe(10_000);
      expect(forza4.expire!(s, 1_010_000)).toBe(s);
      const after = forza4.expire!(s, 1_015_000);
      expect(after.moves).toBe(1);
      expect(after.auto).toBe(true);
      expect(forza4.currentPlayer(after)).toBe('b');
      expect(forza4.deadline!(after)).toBe(1_015_000 + 15_000);
      vi.useRealTimers();
    });

    it('runs each player’s clock only on their turn, and who runs out loses', () => {
      vi.useFakeTimers({ now: 0 });
      let s = setup({ timer: 'clock3' });
      expect(s.clocks).toEqual([180_000, 180_000]);
      vi.setSystemTime(20_000);
      s = play(s, 3);
      expect(s.clocks).toEqual([160_000, 180_000]);
      expect(forza4View(s, 50_000).clockLeft).toEqual([160_000, 150_000]);
      expect(forza4.deadline!(s)).toBe(200_000);
      const lost = forza4.expire!(s, 200_000);
      expect(forza4.result(lost)).toEqual({ winners: ['a'] });
      expect(lost.timedOut).toBe(true);
      expect(forza4.deadline!(lost)).toBeNull();
      // A move arriving after the clock ran out, before the server applies it, is refused.
      vi.setSystemTime(200_001);
      expect(forza4.checkMove(s, { col: 3 }, 'b')).toEqual({ ok: false, error: 'Tempo scaduto' });
      vi.useRealTimers();
    });
  });
});

describe('forza4 CPU', () => {
  it('wins when it can', () => {
    const s = play(setup(), 0, 0, 1, 1, 2, 2);
    expect(forza4CpuMove(s, 2)).toBe(3);
  });

  it('blocks the opponent', () => {
    const s = play(setup(), 0, 6, 1, 6, 2);
    expect(forza4CpuMove(s, 2)).toBe(3);
  });

  it('only plays in free columns', () => {
    const s = play(setup(), 0, 0, 0, 0, 0, 0);
    for (let i = 0; i < 20; i++) expect(forza4CpuMove(s, 1, 1)).not.toBe(0);
  });
});
