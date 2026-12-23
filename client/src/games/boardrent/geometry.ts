/*
 * Where the 40 squares are on the board: a grid of 11 × 11 with bigger
 * corners. The start is at the bottom right and the play goes clockwise.
 */

/** Width of a corner, in squares. */
export const CORNER = 1.5;
const SIZE = 9 + 2 * CORNER;

export type BoardSide = 'bottom' | 'left' | 'top' | 'right';

export const squareSide = (i: number): BoardSide => (['bottom', 'left', 'top', 'right'] as const)[Math.floor(i / 10)];

/** Column and row of a square in the grid (1–11). */
export function squareCell(i: number): { col: number; row: number } {
  const step = i % 10;
  switch (squareSide(i)) {
    case 'bottom':
      return { col: 11 - step, row: 11 };
    case 'left':
      return { col: 1, row: 11 - step };
    case 'top':
      return { col: 1 + step, row: 1 };
    case 'right':
      return { col: 11, row: 1 + step };
  }
}

/** Middle of a column or row, in % of the board. */
function middle(line: number): number {
  const at = line === 1 ? CORNER / 2 : line === 11 ? SIZE - CORNER / 2 : CORNER + (line - 2) + 0.5;
  return (at / SIZE) * 100;
}

/** Middle of a square, in % of the board. */
export function squareCenter(i: number): { x: number; y: number } {
  const { col, row } = squareCell(i);
  return { x: middle(col), y: middle(row) };
}

/** Squares crossed one by one from `from` to `to`, going forward. */
export function walkPath(from: number, to: number): number[] {
  const path: number[] = [];
  for (let i = from; i !== to; ) {
    i = (i + 1) % 40;
    path.push(i);
  }
  return path;
}
