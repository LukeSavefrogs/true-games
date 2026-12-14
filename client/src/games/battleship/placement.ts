import { BATTLESHIP_SIZE, battleshipShipCells } from '@veroplay/shared';

const N = BATTLESHIP_SIZE;

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Bow of a ship held by its `grab`-th cell over `cell`: moved back if it would
 * stick out of the grid.
 */
export function bowAt(cell: number, size: number, vertical: boolean, grab = 0) {
  const row = Math.floor(cell / N) - (vertical ? grab : 0);
  const col = (cell % N) - (vertical ? 0 : grab);
  return clamp(row, 0, vertical ? N - size : N - 1) * N + clamp(col, 0, vertical ? N - 1 : N - size);
}

/**
 * Bow of a ship turned around its own bow (`fits` tells which cells are free):
 * if it doesn't fit, it slides along its new direction to the nearest spot
 * that does. Null if there is none.
 */
export function rotatedBow(bow: number, size: number, vertical: boolean, fits: (cells: number[]) => boolean) {
  const row = Math.floor(bow / N);
  const col = bow % N;
  for (let shift = 0; shift < size; shift++) {
    for (const d of shift ? [-shift, shift] : [0]) {
      const r = vertical ? row + d : row;
      const c = vertical ? col : col + d;
      if (r < 0 || c < 0 || r >= N || c >= N) continue;
      const cells = battleshipShipCells(r * N + c, size, vertical);
      if (cells && fits(cells)) return cells[0];
    }
  }
  return null;
}
