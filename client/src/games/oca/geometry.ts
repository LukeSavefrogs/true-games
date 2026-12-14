import { OCA_GOAL } from '@veroplay/shared';

/** Board side, in squares: 8×8 = the start plus the 63 squares. */
export const OCA_SIDE = 8;

/** [row, column] of a square on the 8×8 grid. */
export type Cell = [number, number];

/**
 * Squares 0 (start, bottom left) to 63 (goal, near the center): a square
 * spiral running clockwise from the bottom row inward.
 */
export const OCA_CELLS: Cell[] = (() => {
  const cells: Cell[] = [];
  let [top, left, bottom, right] = [0, 0, OCA_SIDE - 1, OCA_SIDE - 1];
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) cells.push([bottom, c]);
    bottom--;
    for (let r = bottom; r >= top; r--) cells.push([r, right]);
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) cells.push([top, c]);
      top++;
    }
    if (left <= right) {
      for (let r = top; r <= bottom; r++) cells.push([r, left]);
      left++;
    }
  }
  return cells.slice(0, OCA_GOAL + 1);
})();

/** Center of a square, in board units (one square = 1). */
export const ocaCenter = (square: number): [number, number] => {
  const [r, c] = OCA_CELLS[square];
  return [c + 0.5, r + 0.5];
};
