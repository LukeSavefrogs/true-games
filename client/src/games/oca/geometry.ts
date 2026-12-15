import { OCA_GOAL } from '@veroplay/shared';

/**
 * The board: a rounded spiral running counterclockwise from the bottom left inward,
 * as in a printed Gioco dell'Oca (right along the bottom, then up). Squares 0 (start) to 62 are curved cells
 * of equal length along it; 63 (the goal) is the island in the middle.
 * Units are those of the SVG viewBox.
 */
export const OCA_W = 300;
export const OCA_H = 420;

/** Width of the track and of the gap between two turns of the spiral. */
const BAND = 26;
const GAP = 5;
const STEP = BAND + GAP;
/** Space around the board and corner radius of the outer turn. */
const MARGIN = 8;
const RADIUS = 78;
/** Smallest half-width of the goal island. */
const ISLAND = 30;

type Pt = [number, number];

/** Point at arc length `s` along a rounded rectangle (center 0,0), from the bottom-left end of the bottom side, then up the right side, left along the top and down (counterclockwise on screen). */
function roundRectPoint(hw: number, hh: number, r: number, s: number): Pt {
  const sx = 2 * (hw - r);
  const sy = 2 * (hh - r);
  const q = (Math.PI * r) / 2;
  const arc = (cx: number, cy: number, from: number, t: number): Pt => {
    const a = from - t / r;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  if (s < sx) return [-hw + r + s, hh];
  s -= sx;
  if (s < q) return arc(hw - r, hh - r, Math.PI / 2, s);
  s -= q;
  if (s < sy) return [hw, hh - r - s];
  s -= sy;
  if (s < q) return arc(hw - r, -hh + r, 0, s);
  s -= q;
  if (s < sx) return [hw - r - s, -hh];
  s -= sx;
  if (s < q) return arc(-hw + r, -hh + r, -Math.PI / 2, s);
  s -= q;
  if (s < sy) return [-hw, -hh + r + s];
  s -= sy;
  return arc(-hw + r, hh - r, -Math.PI, Math.min(s, q));
}

const perimeter = (hw: number, hh: number, r: number) => 4 * (hw - r) + 4 * (hh - r) + 2 * Math.PI * r;

/** Length of the straight stretch, down the left side, where the track moves in to the next turn. */
const SHIFT = 150;

/**
 * Half sizes and corner radius of turn `n` (0 = the outer one) of the
 * track's center line: concentric rounded rectangles with straight sides.
 * Inner corners stay wide (the gap between turns opens a bit there), so
 * the curved squares aren't squeezed.
 */
function turnShape(n: number) {
  const inset = MARGIN + BAND / 2 + STEP * n;
  const hw = OCA_W / 2 - inset;
  const hh = OCA_H / 2 - inset;
  return { hw, hh, r: Math.min(Math.max(RADIUS - STEP * n * 0.6, 36), hw) };
}

/** Fraction of turn `n` where it starts moving in to the next turn. */
function blendStart(n: number) {
  const { hw, hh, r } = turnShape(n);
  const len = perimeter(hw, hh, r);
  return (len - (Math.PI * r) / 2 - SHIFT) / len;
}

/**
 * Point of the center line at `turns` (whole turns plus the fraction of the
 * next one). Each turn runs along its own rectangle; near the end of its left
 * side it changes lane smoothly into the next turn, whose last corner it then
 * follows, so the curves keep the track's width.
 */
function spiralPoint(turns: number): Pt {
  const n = Math.floor(turns);
  const cur = turnShape(n);
  const len = perimeter(cur.hw, cur.hh, cur.r);
  const s = (turns - n) * len;
  const corner = (Math.PI * cur.r) / 2;
  const from = len - corner - SHIFT;
  if (s < from) return roundRectPoint(cur.hw, cur.hh, cur.r, s);
  const next = turnShape(n + 1);
  if (s < len - corner) {
    const k = (s - from) / SHIFT;
    const e = k * k * (3 - 2 * k);
    const y0 = roundRectPoint(cur.hw, cur.hh, cur.r, from)[1];
    const y1 = next.hh - next.r;
    return [-cur.hw + (cur.hw - next.hw) * e, y0 + (y1 - y0) * k];
  }
  const nextCorner = (Math.PI * next.r) / 2;
  const t = (s - (len - corner)) / corner;
  return roundRectPoint(next.hw, next.hh, next.r, perimeter(next.hw, next.hh, next.r) - nextCorner * (1 - t));
}

/**
 * How many turns fit before the island gets too narrow, ending on a straight
 * stretch rather than halfway into the next turn.
 */
const TURNS = (() => {
  const turns = (OCA_W / 2 - MARGIN - BAND - GAP - ISLAND) / STEP;
  const n = Math.floor(turns);
  return Math.min(turns, n + blendStart(n));
})();

/** Center line of the spiral, densely sampled, with the arc length at each point. */
const LINE: { p: Pt; at: number }[] = (() => {
  const out: { p: Pt; at: number }[] = [];
  const samples = 3000;
  let at = 0;
  for (let i = 0; i <= samples; i++) {
    const [x, y] = spiralPoint((TURNS * i) / samples);
    const p: Pt = [x + OCA_W / 2, y + OCA_H / 2];
    if (out.length) at += Math.hypot(p[0] - out.at(-1)!.p[0], p[1] - out.at(-1)!.p[1]);
    out.push({ p, at });
  }
  return out;
})();

const LENGTH = LINE.at(-1)!.at;
/** Length of a square along the track. */
const CELL = LENGTH / OCA_GOAL;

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
  // The spiral turns counterclockwise on screen: the outside is on the right of the direction.
  const n: Pt = [-(b.p[1] - a.p[1]) / len, (b.p[0] - a.p[0]) / len];
  return { p, n };
}

export interface OcaCellShape {
  /** SVG path of the curved cell. */
  d: string;
  /** Center of the cell. */
  c: Pt;
}

/** Shapes of squares 0 to 62. */
export const OCA_CELLS: OcaCellShape[] = Array.from({ length: OCA_GOAL }, (_, sq) => {
  const from = sq * CELL;
  const to = from + CELL;
  const steps = 8;
  const outer: Pt[] = [];
  const inner: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const { p, n } = lineAt(from + ((to - from) * i) / steps);
    outer.push([p[0] + (n[0] * BAND) / 2, p[1] + (n[1] * BAND) / 2]);
    inner.push([p[0] - (n[0] * BAND) / 2, p[1] - (n[1] * BAND) / 2]);
  }
  const pts = [...outer, ...inner.reverse()];
  const d = `M${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}Z`;
  return { d, c: lineAt(from + CELL / 2).p };
});

/** The goal island in the middle. */
export const OCA_ISLAND = (() => {
  const { hw, hh } = turnShape(TURNS);
  const inset = BAND / 2 + GAP;
  const w = 2 * (hw - inset);
  const h = 2 * (hh - inset);
  return { x: OCA_W / 2 - w / 2, y: OCA_H / 2 - h / 2, w, h, r: Math.min(w / 2, 30) };
})();

/** The track's center line as an SVG path (drawn under the cells). */
export const OCA_TRACK = `M${LINE.filter((_, i) => i % 6 === 0 || i === LINE.length - 1)
  .map(({ p: [x, y] }) => `${x.toFixed(1)},${y.toFixed(1)}`)
  .join('L')}`;

export const OCA_BAND = BAND;
export const OCA_STEP = STEP;

/** Where a pawn on `square` stands. */
export const ocaCenter = (square: number): Pt =>
  square >= OCA_GOAL ? [OCA_ISLAND.x + OCA_ISLAND.w / 2, OCA_ISLAND.y + OCA_ISLAND.h * 0.62] : OCA_CELLS[square].c;
