import { describe, expect, it } from 'vitest';
import {
  SUDOKU_BOXES,
  SUDOKU_LEVELS,
  SUDOKU_MAX_MISTAKES,
  SUDOKU_PEERS,
  sudokuCountSolutions,
  sudokuErase,
  sudokuGenerate,
  sudokuGrade,
  sudokuHint,
  sudokuLocked,
  sudokuNotes,
  sudokuPlace,
  sudokuPlaced,
  sudokuStart,
  sudokuToggleNote,
  sudokuWrong,
  type SudokuState,
} from './sudoku';

/** Seeded random numbers (mulberry32), so the puzzles are always the same. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const isValidSolution = (g: number[]) =>
  g.every((v, c) => v >= 1 && v <= 9 && SUDOKU_PEERS[c].every((p) => g[p] !== v));

/** A cell to find, and a wrong number for it. */
function openCell(s: SudokuState, from = 0) {
  const cell = s.values.findIndex((v, i) => i >= from && v === 0);
  return { cell, right: s.solution[cell], wrong: (s.solution[cell] % 9) + 1 };
}

describe('sudoku generator', () => {
  it.each(SUDOKU_LEVELS)('makes %s puzzles with one solution, of the right grade', (level) => {
    const p = sudokuGenerate(level, seeded(7));
    expect(isValidSolution(p.solution)).toBe(true);
    expect(p.givens.every((v, i) => v === 0 || v === p.solution[i])).toBe(true);
    expect(sudokuCountSolutions(p.givens)).toBe(1);
    expect(sudokuGrade(p.givens)).toBe({ easy: 1, medium: 1, hard: 2, master: 3 }[level]);
  });

  it('gives fewer clues to medium than to easy', () => {
    const clues = (l: 'easy' | 'medium') => sudokuGenerate(l, seeded(3)).givens.filter(Boolean).length;
    expect(clues('easy')).toBeGreaterThan(clues('medium'));
  });

  it('gives the same puzzle for the same seed', () => {
    expect(sudokuGenerate('hard', seeded(42))).toEqual(sudokuGenerate('hard', seeded(42)));
  });

  it('counts solutions and grades broken grids', () => {
    const empty = new Array(81).fill(0);
    expect(sudokuCountSolutions(empty)).toBe(2);
    const dup = [...empty];
    dup[0] = dup[1] = 5;
    expect(sudokuCountSolutions(dup)).toBe(0);
    expect(sudokuGrade(dup)).toBe(0);
  });
});

describe('sudoku moves', () => {
  const puzzle = sudokuGenerate('easy', seeded(1));

  it('starts with the givens and nothing else', () => {
    const s = sudokuStart(puzzle);
    expect(s.values).toEqual(puzzle.givens);
    expect(s).toMatchObject({ mistakes: 0, hints: 0, over: null });
  });

  it('locks a right number and clears its pencil marks in row, column and box', () => {
    let s = sudokuStart(puzzle);
    const { cell, right } = openCell(s);
    const peer = SUDOKU_PEERS[cell].find((p) => s.values[p] === 0)!;
    s = sudokuToggleNote(s, peer, right);
    s = sudokuToggleNote(s, peer, (right % 9) + 1);
    s = sudokuPlace(s, cell, right);
    expect(sudokuLocked(s, cell)).toBe(true);
    expect(sudokuNotes(s, peer)).toEqual([(right % 9) + 1]);
    expect(sudokuErase(s, cell)).toBe(s);
    expect(sudokuPlace(s, cell, (right % 9) + 1)).toBe(s);
  });

  it('counts a wrong number as a mistake, until the game is lost', () => {
    let s = sudokuStart(puzzle);
    const { cell, wrong } = openCell(s);
    s = sudokuPlace(s, cell, wrong);
    expect(sudokuWrong(s, cell)).toBe(true);
    expect(s.mistakes).toBe(1);
    // The same number again isn't a new mistake; erasing it frees the cell.
    expect(sudokuPlace(s, cell, wrong)).toBe(s);
    s = sudokuErase(s, cell);
    expect(s.values[cell]).toBe(0);
    for (let i = 1; i < SUDOKU_MAX_MISTAKES.easy; i++) s = sudokuPlace(sudokuErase(s, cell), cell, wrong);
    expect(s.mistakes).toBe(5);
    expect(s.over).toBe('lost');
    expect(sudokuPlace(s, cell, openCell(s).right)).toBe(s);
  });

  it('allows 3 mistakes in hard and master', () => {
    expect(SUDOKU_MAX_MISTAKES).toEqual({ easy: 5, medium: 5, hard: 3, master: 3 });
  });

  it('keeps pencil marks only in empty cells', () => {
    let s = sudokuStart(puzzle);
    const given = s.values.findIndex((v) => v !== 0);
    expect(sudokuToggleNote(s, given, 1)).toBe(s);
    const { cell } = openCell(s);
    s = sudokuToggleNote(sudokuToggleNote(s, cell, 3), cell, 7);
    expect(sudokuNotes(s, cell)).toEqual([3, 7]);
    s = sudokuToggleNote(s, cell, 3);
    expect(sudokuNotes(s, cell)).toEqual([7]);
    s = sudokuErase(s, cell);
    expect(sudokuNotes(s, cell)).toEqual([]);
  });

  it('earns a hint for each box completed, and spends it on a cell', () => {
    let s = sudokuStart(puzzle);
    const box = SUDOKU_BOXES.findIndex((cells, b) => !s.boxesDone[b] && cells.some((c) => s.values[c] === 0));
    const cells = SUDOKU_BOXES[box].filter((c) => s.values[c] === 0);
    const { cell } = openCell(s);
    expect(sudokuHint(s, cell)).toBe(s);
    for (const c of cells) s = sudokuPlace(s, c, s.solution[c]);
    expect(s.hints).toBe(1);
    // A box gives its hint only once.
    expect(sudokuPlace(s, cells[0], s.solution[cells[0]]).hints).toBe(1);
    const target = openCell(s).cell;
    const before = s.mistakes;
    s = sudokuHint(s, target);
    expect(sudokuLocked(s, target)).toBe(true);
    expect(s.mistakes).toBe(before);
    expect(s.hints).toBe(s.boxesDone.filter(Boolean).length - sudokuStart(puzzle).boxesDone.filter(Boolean).length - 1);
  });

  it('is won when every cell is right', () => {
    let s = sudokuStart(puzzle);
    for (let c = 0; c < 81; c++) if (s.values[c] === 0) s = sudokuPlace(s, c, s.solution[c]);
    expect(s.over).toBe('won');
    for (let d = 1; d <= 9; d++) expect(sudokuPlaced(s, d)).toBe(9);
  });
});
