import { msg } from '@lingui/core/macro';
import { LUDO_BASE, LUDO_HOME, LUDO_LAST_TRACK, ludoSquare } from '@veroplay/shared';

/** [row, column] on a 15×15 grid */
export type Cell = [number, number];

/** Italian keys: translate with t() at render. */
export const COLOR_NAMES = [msg`Rosso`, msg`Verde`, msg`Giallo`, msg`Blu`] as const;

/** Shared clockwise track, starting from color 0's start square. */
export const TRACK: Cell[] = [
  ...[1, 2, 3, 4, 5].map((c): Cell => [6, c]),
  ...[5, 4, 3, 2, 1, 0].map((r): Cell => [r, 6]),
  [0, 7],
  ...[0, 1, 2, 3, 4, 5].map((r): Cell => [r, 8]),
  ...[9, 10, 11, 12, 13, 14].map((c): Cell => [6, c]),
  [7, 14],
  ...[14, 13, 12, 11, 10, 9].map((c): Cell => [8, c]),
  ...[9, 10, 11, 12, 13, 14].map((r): Cell => [r, 8]),
  [14, 7],
  ...[14, 13, 12, 11, 10, 9].map((r): Cell => [r, 6]),
  ...[5, 4, 3, 2, 1, 0].map((c): Cell => [8, c]),
  [7, 0],
  [6, 0],
];

const steps = [1, 2, 3, 4, 5];
/** Home column of each color (5 squares toward the center). */
export const HOME_COLUMN: Cell[][] = [
  steps.map((i): Cell => [7, i]),
  steps.map((i): Cell => [i, 7]),
  steps.map((i): Cell => [7, 14 - i]),
  steps.map((i): Cell => [14 - i, 7]),
];

/** Top-left corner of each color's 6×6 base. */
export const BASE_ORIGIN: Cell[] = [
  [0, 0],
  [0, 9],
  [9, 9],
  [9, 0],
];

/** Center point (home triangle) of each color. */
const FINISH: [number, number][] = [
  [7.5, 6.55],
  [6.55, 7.5],
  [7.5, 8.45],
  [8.45, 7.5],
];

/** Center (in grid units) where a pawn is drawn. */
export function tokenPoint(color: number, progress: number, index: number): [number, number] {
  if (progress === LUDO_BASE) {
    const [r, c] = BASE_ORIGIN[color];
    return [r + 2 + (index >> 1) * 2, c + 2 + (index & 1) * 2];
  }
  if (progress === LUDO_HOME) {
    const [r, c] = FINISH[color];
    const off = (index - 1.5) * 0.28;
    return color % 2 === 0 ? [r + off, c] : [r, c + off];
  }
  const [r, c] =
    progress <= LUDO_LAST_TRACK
      ? TRACK[ludoSquare(color, progress)]
      : HOME_COLUMN[color][progress - LUDO_LAST_TRACK - 1];
  return [r + 0.5, c + 0.5];
}
