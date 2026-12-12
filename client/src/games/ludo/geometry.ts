import { LUDO_BASE, LUDO_HOME, LUDO_LAST_TRACK, ludoSquare } from '@veroplay/shared';

/** [riga, colonna] su una griglia 15×15 */
export type Cell = [number, number];

export const COLOR_NAMES = ['Rosso', 'Verde', 'Giallo', 'Blu'] as const;

/** Percorso comune in senso orario, dalla partenza del colore 0. */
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
/** Colonna di arrivo di ogni colore (5 caselle verso il centro). */
export const HOME_COLUMN: Cell[][] = [
  steps.map((i): Cell => [7, i]),
  steps.map((i): Cell => [i, 7]),
  steps.map((i): Cell => [7, 14 - i]),
  steps.map((i): Cell => [14 - i, 7]),
];

/** Angolo in alto a sinistra della base 6×6 di ogni colore. */
export const BASE_ORIGIN: Cell[] = [[0, 0], [0, 9], [9, 9], [9, 0]];

/** Punto del centro (triangolo di arrivo) di ogni colore. */
const FINISH: [number, number][] = [[7.5, 6.55], [6.55, 7.5], [7.5, 8.45], [8.45, 7.5]];

/** Centro (in unità di griglia) dove disegnare una pedina. */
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
  const [r, c] = progress <= LUDO_LAST_TRACK
    ? TRACK[ludoSquare(color, progress)]
    : HOME_COLUMN[color][progress - LUDO_LAST_TRACK - 1];
  return [r + 0.5, c + 0.5];
}
