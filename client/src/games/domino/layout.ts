import type { DominoEnd, DominoTile } from '@veroplay/shared';

/**
 * A tile placed on the table, in units of half a tile (a tile is 2×1):
 * `x`, `y` are its top left corner, `values` the halves from left to right
 * (or top to bottom when vertical).
 */
export interface Placed {
  x: number;
  y: number;
  vertical: boolean;
  values: [number, number];
}

interface Cursor {
  /** Edge of the line where the next tile attaches. */
  x: number;
  /** Center of the current row. */
  row: number;
  dir: 1 | -1;
  /** The last tile laid is a double, standing crosswise. */
  afterDouble: boolean;
}

/**
 * Lays an arm of the line, from the center outwards: in a row towards
 * `dir` until `half` units from the center, then a tile turns the corner
 * and the line comes back on the next row (below for the right arm, above
 * for the left one). Doubles stand crosswise, except at the corners.
 */
function layArm(tiles: readonly DominoTile[], start: Cursor, down: 1 | -1, half: number): Placed[] {
  const out: Placed[] = [];
  const c = { ...start };
  for (const [inner, outer] of tiles) {
    const double = inner === outer;
    const width = double ? 1 : 2;
    if (Math.abs(c.x + c.dir * width) > half) {
      // The corner: a vertical tile under (or over) the end of the row.
      const offset = c.afterDouble ? 1 : 0.5;
      const near = c.row + down * offset;
      const far = near + down * 2;
      out.push({
        x: c.dir > 0 ? c.x - 1 : c.x,
        y: Math.min(near, far),
        vertical: true,
        values: down > 0 ? [inner, outer] : [outer, inner],
      });
      c.row = far - down * 0.5;
      c.x += c.dir > 0 ? -1 : 1;
      c.dir = c.dir > 0 ? -1 : 1;
      c.afterDouble = false;
      continue;
    }
    const left = c.dir > 0 ? c.x : c.x - width;
    if (double) out.push({ x: left, y: c.row - 1, vertical: true, values: [inner, outer] });
    else out.push({ x: left, y: c.row - 0.5, vertical: false, values: c.dir > 0 ? [inner, outer] : [outer, inner] });
    c.x += c.dir * width;
    c.afterDouble = double;
  }
  return out;
}

export interface Line {
  center: DominoTile | null;
  left: readonly DominoTile[];
  right: readonly DominoTile[];
}

/** Center tile, as placed. */
function centerOf(center: DominoTile): { tile: Placed; double: boolean; halfWidth: number } {
  const double = center[0] === center[1];
  return double
    ? { tile: { x: -0.5, y: -1, vertical: true, values: [center[0], center[1]] }, double, halfWidth: 0.5 }
    : { tile: { x: -1, y: -0.5, vertical: false, values: [center[0], center[1]] }, double, halfWidth: 1 };
}

/** Every tile of the line, with `half` units of room on each side of the center. */
export function layLine(line: Line, half: number): Placed[] {
  if (!line.center) return [];
  const { tile, double, halfWidth } = centerOf(line.center);
  return [
    ...layArm(line.left, { x: -halfWidth, row: 0, dir: -1, afterDouble: double }, -1, half).reverse(),
    tile,
    ...layArm(line.right, { x: halfWidth, row: 0, dir: 1, afterDouble: double }, 1, half),
  ];
}

/** Where `tile` would go at `end`, to show the free spot (the center if the line is empty). */
export function ghostAt(
  line: Line,
  half: number,
  tile: DominoTile,
  end: DominoEnd,
  ends: [number, number] | null,
): Placed {
  if (!line.center || !ends) return centerOf(tile).tile;
  const at = end === 'left' ? ends[0] : ends[1];
  const placed: DominoTile = tile[0] === at ? tile : [tile[1], tile[0]];
  const arm = end === 'left' ? line.left : line.right;
  const { double, halfWidth } = centerOf(line.center);
  const start: Cursor = {
    x: end === 'left' ? -halfWidth : halfWidth,
    row: 0,
    dir: end === 'left' ? -1 : 1,
    afterDouble: double,
  };
  return layArm([...arm, placed], start, end === 'left' ? -1 : 1, half).at(-1)!;
}

/** Bounding box of some tiles: [minX, minY, width, height]. */
export function bounds(tiles: readonly Placed[]): [number, number, number, number] {
  if (!tiles.length) return [-1, -1, 2, 2];
  const xs = tiles.flatMap((t) => [t.x, t.x + (t.vertical ? 1 : 2)]);
  const ys = tiles.flatMap((t) => [t.y, t.y + (t.vertical ? 2 : 1)]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  return [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0];
}

/** True if two placed tiles overlap (touching is fine). */
export function overlap(a: Placed, b: Placed): boolean {
  const [aw, ah] = a.vertical ? [1, 2] : [2, 1];
  const [bw, bh] = b.vertical ? [1, 2] : [2, 1];
  const eps = 1e-9;
  return a.x < b.x + bw - eps && b.x < a.x + aw - eps && a.y < b.y + bh - eps && b.y < a.y + ah - eps;
}
