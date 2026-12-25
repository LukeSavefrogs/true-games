import { GOOSE_FLOOR, GOOSE_GOAL, type GooseBoardId } from '@veroplay/shared';

/*
 * The path of each themed board, in the units of the SVG viewBox (the same as
 * the classic one, 300×420). The classic board is in ../geometry.ts.
 */

type Pt = [number, number];

export interface GooseLayout {
  /** Shapes of squares 0 to 62: their outline and center. */
  cells: { d: string; c: Pt }[];
  /** Where a pawn on the goal stands, and where its number is written. */
  goal: Pt;
  goalLabel: Pt;
  /** A line joining the squares, when they are apart. */
  trail?: string;
}

const fixed = (n: number) => n.toFixed(1);
const outline = (pts: Pt[]) => pts.map(([x, y]) => `${fixed(x)},${fixed(y)}`).join('L');

/** Reads a line of points by its length: the point at `s`, with its normal. */
function measured(line: Pt[]) {
  const at = [0];
  for (let i = 1; i < line.length; i++) {
    at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  }
  const length = at.at(-1)!;
  const point = (s: number): { p: Pt; n: Pt } => {
    const i = Math.max(
      1,
      at.findIndex((x) => x >= Math.min(s, length)),
    );
    const [a, b] = [line[i - 1], line[i]];
    const size = at[i] - at[i - 1] || 1;
    const k = (Math.min(s, length) - at[i - 1]) / size;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    return { p: [a[0] + dx * k, a[1] + dy * k], n: [-dy / size, dx / size] };
  };
  return { point, cell: length / GOOSE_GOAL };
}

const squares = <T>(make: (square: number) => T): T[] => Array.from({ length: GOOSE_GOAL }, (_, i) => make(i));

/** Squares side by side along a line, `width` wide. */
function road(line: Pt[], width: number): GooseLayout['cells'] {
  const { point, cell } = measured(line);
  const steps = 6;
  return squares((sq) => {
    const outer: Pt[] = [];
    const inner: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const { p, n } = point(cell * (sq + i / steps));
      outer.push([p[0] + (n[0] * width) / 2, p[1] + (n[1] * width) / 2]);
      inner.push([p[0] - (n[0] * width) / 2, p[1] - (n[1] * width) / 2]);
    }
    return { d: `M${outline([...outer, ...inner.reverse()])}Z`, c: point(cell * (sq + 0.5)).p };
  });
}

/** Migration: a winding road, from the top to the lagoon at the bottom. */
const migration = (): GooseLayout => {
  const [left, right, row, rows] = [48, 252, 54, 6];
  const line: Pt[] = [];
  const straight = (from: number, to: number, y: number) => {
    const n = Math.abs(to - from);
    for (let i = 0; i < n; i++) line.push([from + Math.sign(to - from) * i, y]);
  };
  let y = 32;
  straight(6, left, y);
  for (let k = 0; k < rows; k++, y += row) {
    const side = k % 2 ? -1 : 1;
    if (side === 1) straight(left, right, y);
    else straight(right, left, y);
    for (let i = 0; i < 40; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 40;
      const x = (side === 1 ? right : left) + (side * row * Math.cos(a)) / 2;
      line.push([x, y + row / 2 + (row * Math.sin(a)) / 2]);
    }
  }
  straight(left, 113, y);
  // Gently wavy, like a flight.
  const wavy = line.map(([x, py]): Pt => [x, py + 2.5 * Math.sin(x / 26)]);
  return { cells: road(wavy, 30), goal: [246, 372], goalLabel: [138, 352] };
};

/** Points of the pirates' route, joined by a smooth curve. */
// biome-ignore format: a list of numbers, better on few lines
const ROUTE: Pt[] = [
  [24, 398], [22, 330], [30, 265], [20, 200], [28, 135], [22, 72], [54, 28], [86, 66], [78, 130], [88, 195], [78, 258],
  [84, 322], [98, 372], [138, 396], [186, 388], [232, 396], [274, 368], [270, 306], [278, 240], [268, 176], [278, 112],
  [266, 52], [222, 24], [172, 30], [134, 54], [130, 112], [136, 172], [128, 232], [136, 296], [168, 336], [212, 328],
  [226, 284], [218, 238], [204, 212],
];

/** A smooth curve through the points (Catmull-Rom). */
function curve(through: Pt[]): Pt[] {
  const line: Pt[] = [];
  for (let i = 0; i < through.length - 1; i++) {
    const [a, b, c, d] = [through[i - 1] ?? through[i], through[i], through[i + 1], through[i + 2] ?? through[i + 1]];
    const axis = (j: 0 | 1, t: number) =>
      0.5 *
      (2 * b[j] +
        (c[j] - a[j]) * t +
        (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t ** 2 +
        (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
    for (let k = 0; k < 20; k++) line.push([axis(0, k / 20), axis(1, k / 20)]);
  }
  line.push(through.at(-1)!);
  return line;
}

/** Pirates: islets on a chart. */
const pirates = (): GooseLayout => {
  const line = curve(ROUTE);
  const { point, cell } = measured(line);
  const r = 12.8;
  return {
    cells: squares((sq) => {
      const c = point(cell * (sq + 0.5)).p;
      return { d: `M${fixed(c[0] - r)},${fixed(c[1])}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0Z`, c };
    }),
    goal: [206, 172],
    goalLabel: [172, 148],
    trail: `M${outline(line.filter((_, i) => i % 4 === 0))}`,
  };
};

/** Space: an orbit closing in on the Moon, two turns and a half. */
const space = (): GooseLayout => {
  const turns = 2.5;
  const n = 900;
  const line = Array.from({ length: n + 1 }, (_, i): Pt => {
    const a = Math.PI / 2 - (turns * 2 * Math.PI * i) / n;
    const r = 130 - (34 * turns * i) / n;
    return [150 + r * Math.cos(a), 210 + (r + 42) * Math.sin(a)];
  });
  return { cells: road(line, 28.5), goal: [152, 240], goalLabel: [150, 169] };
};

/** The rooms of the castle: size, and where the floors start from. */
export const CASTLE = { x: 24, w: 28 * GOOSE_FLOOR, h: 42, bottom: 408, floors: 7 };

/** Castle: floors to climb, going right and left in turn. */
const castle = (): GooseLayout => {
  const w = CASTLE.w / GOOSE_FLOOR;
  const { h } = CASTLE;
  return {
    cells: squares((sq) => {
      const floor = Math.floor(sq / GOOSE_FLOOR);
      const i = sq % GOOSE_FLOOR;
      const x = CASTLE.x + (floor % 2 ? GOOSE_FLOOR - 1 - i : i) * w;
      const y = CASTLE.bottom - (floor + 1) * h;
      const d = `M${x + 1.2},${y + h - 4}V${y + 9}q0,-6 6,-6h${fixed(w - 14.4)}q6,0 6,6V${y + h - 4}Z`;
      return { d, c: [x + w / 2, y + h / 2] };
    }),
    goal: [244, 103],
    goalLabel: [230, 65],
  };
};

export type ThemedBoardId = Exclude<GooseBoardId, 'classic'>;

export const LAYOUTS: Record<ThemedBoardId, GooseLayout> = {
  migration: migration(),
  pirates: pirates(),
  space: space(),
  castle: castle(),
};
