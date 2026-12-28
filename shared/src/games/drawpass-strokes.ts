/** The drawings of DrawPass, in all its modes: a list of strokes. */

/** Drawings are squares of this side, whatever the screen: every client scales them. */
export const DRAWPASS_SIZE = 600;
/** Colors of the brush; the first one is the paper, for the eraser. */
export const DRAWPASS_COLORS = [
  '#ffffff',
  '#2d2843',
  '#9a98a6',
  '#8a5a3c',
  '#dc3b3b',
  '#f0935a',
  '#efb93a',
  '#f5cfae',
  '#6dbb74',
  '#35b5a9',
  '#5c9fe6',
  '#9c6be0',
  '#e8649f',
] as const;
export const DRAWPASS_ERASER = 0;
/** Brush sizes; the eraser is wider. */
export const DRAWPASS_WIDTHS = [5, 12, 26] as const;
export const DRAWPASS_ERASER_WIDTHS = [16, 32, 60] as const;
export const DRAWPASS_MAX_STROKES = 1_500;
export const DRAWPASS_MAX_POINTS = 8_000;

/** A line of a drawing: indices of its color and width, and its points as `[x, y, x, y, …]`. */
export interface DrawPassStroke {
  c: number;
  w: number;
  p: number[];
}

/** A finished drawing, with what its author had to draw: null if they had nothing to go by. */
export interface DrawPassPicture {
  author: number;
  text: string | null;
  strokes: DrawPassStroke[];
  /** Macaron: 0 for the drawing its chain starts from, then the number of the copy. */
  copy?: number;
}

/** Drops the points too close to the one before, always keeping the first and, with `end`, the last. */
export function thin(points: readonly { x: number; y: number }[], gap: number, end = true): number[] {
  const clamp = (v: number) => Math.min(DRAWPASS_SIZE, Math.max(0, Math.round(v)));
  const out: number[] = [];
  points.forEach(({ x, y }, i) => {
    const dx = x - out[out.length - 2];
    const dy = y - out[out.length - 1];
    if (i === 0 || (end && i === points.length - 1) || Math.hypot(dx, dy) >= gap) out.push(clamp(x), clamp(y));
  });
  return out;
}

/**
 * Makes a drawing small enough to send: whole coordinates, and fewer points the longer it is.
 * `max` must leave two points for each stroke.
 */
export function drawPassPack(
  strokes: readonly { c: number; w: number; points: readonly { x: number; y: number }[] }[],
  max = DRAWPASS_MAX_POINTS,
): DrawPassStroke[] {
  const list = strokes.filter((s) => s.points.length > 0).slice(0, DRAWPASS_MAX_STROKES);
  for (let gap = 3; ; gap *= 1.5) {
    const packed = list.map(({ c, w, points }) => ({ c, w, p: thin(points, gap) }));
    if (packed.reduce((n, s) => n + s.p.length / 2, 0) <= max) return packed;
  }
}

/** Points of a drawing kept for the end of the game, when they are all sent together. */
const KEPT_POINTS = DRAWPASS_MAX_STROKES * 2;

/** A lighter copy of a finished drawing. */
export const drawPassKeep = (strokes: readonly DrawPassStroke[]): DrawPassStroke[] =>
  drawPassPack(
    strokes.map(({ c, w, p }) => ({
      c,
      w,
      points: Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[i * 2], y: p[i * 2 + 1] })),
    })),
    KEPT_POINTS,
  );

/** Checks the points of a stroke from outside: null if they aren't valid. */
export function readPoints(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length % 2 !== 0) return null;
  if (raw.length > DRAWPASS_MAX_POINTS * 2) return null;
  return raw.every((v) => Number.isInteger(v) && v >= 0 && v <= DRAWPASS_SIZE) ? (raw as number[]) : null;
}

/** Checks a drawing from outside: null if it isn't a valid one. */
export function readStrokes(raw: unknown): DrawPassStroke[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > DRAWPASS_MAX_STROKES) return null;
  let points = 0;
  const strokes: DrawPassStroke[] = [];
  for (const item of raw) {
    const { c, w, p } = (item ?? {}) as Partial<Record<keyof DrawPassStroke, unknown>>;
    if (!Number.isInteger(c) || !DRAWPASS_COLORS[c as number]) return null;
    if (!Number.isInteger(w) || !DRAWPASS_WIDTHS[w as number]) return null;
    const line = readPoints(p);
    if (!line) return null;
    points += line.length / 2;
    if (points > DRAWPASS_MAX_POINTS) return null;
    strokes.push({ c: c as number, w: w as number, p: line });
  }
  return strokes;
}
