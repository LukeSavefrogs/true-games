import { describe, expect, it } from 'vitest';
import { seededRng } from '../random';
import {
  BLOCK_PUZZLE_MAX_POINTS_PER_SECOND,
  BLOCK_PUZZLE_PIECES,
  BLOCK_PUZZLE_SIZES,
  blockPuzzleCanPlace,
  blockPuzzleCheck,
  blockPuzzleFits,
  blockPuzzlePlace,
  blockPuzzlePoints,
  blockPuzzleStart,
  type BlockPuzzleState,
} from './blockpuzzle';

/** The index of a piece drawn as rows of text. */
function piece(...rows: string[]) {
  const i = BLOCK_PUZZLE_PIECES.findIndex(
    (p) =>
      p.h === rows.length &&
      p.w === rows[0].length &&
      rows.every((row, y) =>
        [...row].every((c, x) => (c === '#') === p.cells.some(([px, py]) => px === x && py === y)),
      ),
  );
  if (i < 0) throw new Error(`no piece ${rows.join('/')}`);
  return i;
}

/** A 9×9 game with the board given as text ('#' a block), and `tray` offered. */
function game(rows: string[], tray: (number | null)[], size: 8 | 9 | 10 = 9): BlockPuzzleState {
  const s = blockPuzzleStart(size, 1);
  const cells = Array<number>(size * size).fill(0);
  rows.forEach((row, y) => [...row].forEach((c, x) => (cells[y * size + x] = c === '#' ? 1 : 0)));
  return { ...s, cells, tray };
}

const dot = piece('#');
const bar3 = piece('###');
const square3 = piece('###', '###', '###');

describe('Block Puzzle', () => {
  it('starts with an empty board and three pieces', () => {
    for (const size of BLOCK_PUZZLE_SIZES) {
      const s = blockPuzzleStart(size, 7);
      expect(s.cells).toHaveLength(size * size);
      expect(s.cells.every((c) => c === 0)).toBe(true);
      expect(s.tray).toHaveLength(3);
      expect(s.tray.every((p) => p !== null)).toBe(true);
      expect(s.over).toBe(false);
    }
  });

  it('deals the same pieces for the same seed', () => {
    expect(blockPuzzleStart(9, 123)).toEqual(blockPuzzleStart(9, 123));
  });

  it('places a piece only inside the board on empty cells', () => {
    const s = game(['#........'], [bar3, dot, dot]);
    expect(blockPuzzleFits(s, bar3, 0, 0)).toBe(false);
    expect(blockPuzzleFits(s, bar3, 1, 0)).toBe(true);
    expect(blockPuzzleFits(s, bar3, 7, 0)).toBe(false);
    expect(blockPuzzleFits(s, bar3, 6, 8)).toBe(true);
    expect(blockPuzzleFits(s, bar3, 0, 9)).toBe(false);
    expect(blockPuzzlePlace(s, 0, 0, 0)).toBeNull();
    const move = blockPuzzlePlace(s, 0, 1, 0)!;
    expect(move.placed).toEqual([1, 2, 3]);
    expect(move.state.tray).toEqual([null, dot, dot]);
    expect(move.points).toBe(3);
    expect(move.state.score).toBe(3);
    // A slot already used can't be played again.
    expect(blockPuzzlePlace(move.state, 0, 5, 5)).toBeNull();
  });

  it('clears full rows and columns together', () => {
    const s = game(
      [
        '########.',
        '........#',
        '........#',
        '........#',
        '........#',
        '........#',
        '........#',
        '........#',
        '........#',
      ],
      [dot, dot, dot],
    );
    const move = blockPuzzlePlace(s, 0, 8, 0)!;
    expect(move.cleared.rows).toEqual([0]);
    expect(move.cleared.cols).toEqual([8]);
    expect(move.cleared.cells).toHaveLength(17);
    expect(move.state.cells.every((c) => c === 0)).toBe(true);
    expect(move.state.lines).toBe(2);
    expect(move.state.bestClear).toBe(2);
    // 1 block, then two lines at once: 2 × (2 × 10).
    expect(move.points).toBe(1 + 40);
  });

  it('clears full 3×3 boxes only on the 9×9 board', () => {
    const rows = ['###', '###', '##.'];
    const nine = blockPuzzlePlace(game(rows, [dot, dot, dot]), 0, 2, 2)!;
    expect(nine.cleared.boxes).toEqual([0]);
    expect(nine.state.cells.every((c) => c === 0)).toBe(true);
    for (const size of [8, 10] as const) {
      const other = blockPuzzlePlace(game(rows, [dot, dot, dot], size), 0, 2, 2)!;
      expect(other.cleared.cells).toEqual([]);
    }
  });

  it('pays more for lines cleared together and for streaks', () => {
    expect(blockPuzzlePoints(3, 0, 0)).toBe(3);
    expect(blockPuzzlePoints(0, 1, 1)).toBe(10);
    expect(blockPuzzlePoints(0, 2, 1)).toBe(40);
    expect(blockPuzzlePoints(0, 3, 1)).toBe(90);
    expect(blockPuzzlePoints(0, 1, 3)).toBe(30);
    expect(blockPuzzlePoints(0, 1, 99)).toBe(blockPuzzlePoints(0, 1, 10));
  });

  it('counts a streak of moves that clear, and resets it', () => {
    const row = (n: number) => '#'.repeat(n).padEnd(9, '.');
    let s = game([row(8), row(8), '.........'], [dot, dot, bar3]);
    let move = blockPuzzlePlace(s, 0, 8, 0)!;
    expect(move.state.streak).toBe(1);
    move = blockPuzzlePlace(move.state, 1, 8, 1)!;
    expect(move.state.streak).toBe(2);
    expect(move.points).toBe(1 + 10 + 10);
    s = move.state;
    move = blockPuzzlePlace(s, 2, 0, 5)!;
    expect(move.state.streak).toBe(0);
  });

  it('deals a new tray once all three pieces are placed', () => {
    let s = game([], [dot, dot, dot]);
    s = blockPuzzlePlace(s, 0, 0, 0)!.state;
    s = blockPuzzlePlace(s, 1, 2, 0)!.state;
    expect(s.tray).toEqual([null, null, dot]);
    s = blockPuzzlePlace(s, 2, 4, 0)!.state;
    expect(s.tray.every((p) => p !== null)).toBe(true);
  });

  it('ends when no piece left fits', () => {
    // A checker of blocks: single holes only, and nothing to clear.
    const full = Array.from({ length: 9 }, (_, y) =>
      Array.from({ length: 9 }, (_, x) => ((x + y) % 2 === 0 ? '#' : '.')).join(''),
    );
    const s = game(full, [dot, square3, square3]);
    expect(blockPuzzleCanPlace(s, square3)).toBe(false);
    const move = blockPuzzlePlace(s, 0, 1, 0)!;
    expect(move.state.over).toBe(true);
    expect(blockPuzzlePlace(move.state, 1, 0, 0)).toBeNull();
  });

  it('plays whole games to the end within the points bound', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = seededRng(seed);
      let s = blockPuzzleStart(([8, 9, 10] as const)[seed % 3], seed);
      let moves = 0;
      while (!s.over && moves < 5000) {
        const options: [number, number, number][] = [];
        s.tray.forEach((p, slot) => {
          if (p === null) return;
          for (let y = 0; y < s.size; y++)
            for (let x = 0; x < s.size; x++) if (blockPuzzleFits(s, p, x, y)) options.push([slot, x, y]);
        });
        expect(options.length).toBeGreaterThan(0);
        const [slot, x, y] = options[Math.floor(rng() * options.length)];
        const move = blockPuzzlePlace(s, slot, x, y)!;
        expect(move.points).toBeLessThanOrEqual(BLOCK_PUZZLE_MAX_POINTS_PER_SECOND / 3);
        s = move.state;
        moves++;
      }
      expect(s.over).toBe(true);
      expect(blockPuzzleCheck(JSON.parse(JSON.stringify(s)))).toEqual(s);
    }
  });

  it('checks a state read back from the device', () => {
    const s = blockPuzzleStart(9, 5);
    expect(blockPuzzleCheck(s)).toEqual(s);
    expect(blockPuzzleCheck(null)).toBeNull();
    expect(blockPuzzleCheck({ ...s, size: 7 })).toBeNull();
    expect(blockPuzzleCheck({ ...s, cells: s.cells.slice(1) })).toBeNull();
    expect(blockPuzzleCheck({ ...s, tray: [null, null, null] })).toBeNull();
    expect(blockPuzzleCheck({ ...s, tray: [999, null, null] })).toBeNull();
    expect(blockPuzzleCheck({ ...s, score: -1 })).toBeNull();
  });
});
