import { GOOSE_GOAL } from '@veroplay/shared';

/**
 * The board, drawn like a printed Game of the Goose: the track starts with a
 * straight row along the bottom, then winds counterclockwise inward in
 * concentric turns with straight sides and round corners (wide at the top,
 * like an amphitheater), with a light road between the turns. Squares 0
 * (start) to 62 are cells of equal length along it; 63 (the goal) is the
 * tall island in the middle. Units are those of the SVG viewBox.
 */
export const GOOSE_W = 300;
export const GOOSE_H = 420;

/** Width of the track and of the road between two turns. */
const BAND = 31;
const GAP = 8;
const STEP = BAND + GAP;
/** Space around the board. */
const MARGIN = 4;
/** Corner radii of the outer turn: at the top (the amphitheater) and at the bottom. */
const TOP_RADIUS = 112;
const BOTTOM_RADIUS = 62;
/** Full turns around the island. */
const TURNS = 3;

type Pt = [number, number];

/** Center line of the outer turn. */
const LEFT = MARGIN + BAND / 2;
const RIGHT = GOOSE_W - LEFT;
const TOP = LEFT;
const BOTTOM = GOOSE_H - LEFT;

/** Inset of the island from the center line of the outer turn. */
const ISLAND_IN = (TURNS - 1) * STEP + BAND / 2 + GAP;
/** The last turn ends with a U-turn under the island, leading into it from below. */
const U_RADIUS = (GOOSE_W / 2 - LEFT - (TURNS - 1) * STEP) / 2;
const U_TOP = BOTTOM - (TURNS - 1) * STEP - BAND / 2 - GAP - U_RADIUS - BAND / 2;

/** The goal island, inside the last turn; the track's end slips under its round bottom. */
export const GOOSE_ISLAND = (() => {
  const x = LEFT + ISLAND_IN;
  const y = TOP + ISLAND_IN;
  const w = RIGHT - ISLAND_IN - x;
  const h = U_TOP + 6 - y;
  return { x, y, w, h, r: w / 2 };
})();

/** Center line of the track, densely sampled, with the arc length at each point. */
const LINE: { p: Pt; at: number }[] = (() => {
  const pts: Pt[] = [];
  const line = (a: Pt, b: Pt) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    for (let i = 0; i < n; i++) pts.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  };
  // A quarter turn counterclockwise on screen, from angle `from` (y pointing down).
  const arc = (cx: number, cy: number, r: number, from: number) => {
    const n = Math.max(2, Math.ceil(r));
    for (let i = 0; i < n; i++) {
      const a = from - ((Math.PI / 2) * i) / n;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  const radius = (r: number) => Math.max(r, 8);
  let x = MARGIN;
  for (let k = 0; k < TURNS; k++) {
    const l = LEFT + k * STEP;
    const r = RIGHT - k * STEP;
    const t = TOP + k * STEP;
    const b = BOTTOM - k * STEP;
    const rb = radius(BOTTOM_RADIUS - k * STEP);
    const rt = radius(TOP_RADIUS - k * STEP);
    line([x, b], [r - rb, b]);
    arc(r - rb, b - rb, rb, Math.PI / 2);
    line([r, b - rb], [r, t + rt]);
    arc(r - rt, t + rt, rt, 0);
    line([r - rt, t], [l + rt, t]);
    arc(l + rt, t + rt, rt, -Math.PI / 2);
    if (k === TURNS - 1) {
      // The last turn goes down, turns under the island and ends going up into it.
      line([l, t + rt], [l, U_TOP]);
      arc(l + U_RADIUS, U_TOP, U_RADIUS, Math.PI);
      arc(l + U_RADIUS, U_TOP, U_RADIUS, Math.PI / 2);
      pts.push([l + 2 * U_RADIUS, U_TOP]);
      break;
    }
    // Down the left side and into the next turn, inside this one.
    const rn = radius(BOTTOM_RADIUS - k * STEP);
    line([l, t + rt], [l, b - STEP - rn]);
    arc(l + rn, b - STEP - rn, rn, Math.PI);
    x = l + rn;
  }
  let at = 0;
  return pts.map((p, i) => {
    if (i) at += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    return { p, at };
  });
})();

const LENGTH = LINE.at(-1)!.at;
/** Length of a square along the track. */
const CELL = LENGTH / GOOSE_GOAL;

/** Point of the center line at arc length `at`, with its unit normal (toward the outside). */
function lineAt(at: number): { p: Pt; n: Pt } {
  let lo = 0;
  let hi = LINE.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (LINE[mid].at <= at) lo = mid;
    else hi = mid;
  }
  const a = LINE[lo];
  const b = LINE[hi];
  const k = b.at > a.at ? (at - a.at) / (b.at - a.at) : 0;
  const p: Pt = [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k];
  const len = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) || 1;
  // The track turns counterclockwise on screen: the outside is on the right of the direction.
  const n: Pt = [-(b.p[1] - a.p[1]) / len, (b.p[0] - a.p[0]) / len];
  return { p, n };
}

export interface GooseCellShape {
  /** SVG path of the cell. */
  d: string;
  /** Center of the cell. */
  c: Pt;
  /** Direction of the track there, in degrees (0 = to the right). */
  angle: number;
}

/** Shapes of squares 0 to 62. */
export const GOOSE_CELLS: GooseCellShape[] = Array.from({ length: GOOSE_GOAL }, (_, sq) => {
  const from = sq * CELL;
  const steps = 8;
  const outer: Pt[] = [];
  const inner: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const { p, n } = lineAt(from + (CELL * i) / steps);
    outer.push([p[0] + (n[0] * BAND) / 2, p[1] + (n[1] * BAND) / 2]);
    inner.push([p[0] - (n[0] * BAND) / 2, p[1] - (n[1] * BAND) / 2]);
  }
  const pts = [...outer, ...inner.reverse()];
  const d = `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}Z`;
  const { p, n } = lineAt(from + CELL / 2);
  return { d, c: p, angle: (Math.atan2(n[0], -n[1]) * 180) / Math.PI };
});

/** The track's center line as an SVG path (drawn under the cells, for the border and the road). */
export const GOOSE_TRACK = `M${LINE.filter((_, i) => i % 4 === 0 || i === LINE.length - 1)
  .map(({ p: [x, y] }) => `${x.toFixed(1)},${y.toFixed(1)}`)
  .join('L')}`;

export const GOOSE_BAND = BAND;
export const GOOSE_GAP = GAP;
export const GOOSE_STEP = STEP;
export const GOOSE_CELL = CELL;

/** Where a pawn on `square` stands. */
export const gooseCenter = (square: number): Pt =>
  square >= GOOSE_GOAL
    ? [GOOSE_ISLAND.x + GOOSE_ISLAND.w / 2, GOOSE_ISLAND.y + GOOSE_ISLAND.h * 0.8]
    : GOOSE_CELLS[square].c;
