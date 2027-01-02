/**
 * Where the holes of the pegboard are, as on a wooden one: two tracks side by
 * side, which both end in the same last hole. To 121 points they go along the
 * top, back along the bottom and then up the middle; to 61, only there and back.
 */
export interface Hole {
  x: number;
  y: number;
}

export interface Track {
  width: number;
  height: number;
  /** Lines between the groups of 5 holes, across both tracks. */
  marks: [Hole, Hole][];
  /** The line down the middle of each track, as an SVG path. */
  lanes: [string, string];
  hole(points: number, seat: number): Hole;
  /** Where the back peg waits before the first points. */
  start(seat: number): Hole;
}

const STEP = 10;
/** Extra room after each group of 5 holes. */
const GROUP_GAP = 3;
/** Half the distance between the two tracks. */
const LANE = 5.5;
const LEFT = 46;
const TOP = 20;

/** A point of the middle line, with the direction towards the outer track. */
interface Mid extends Hole {
  nx: number;
  ny: number;
}

const rowX = (i: number) => LEFT + i * STEP + Math.floor(i / 5) * GROUP_GAP;

/** Holes of a straight part: from left to right, or back. */
function row(count: number, y: number, back: boolean): Mid[] {
  return Array.from({ length: count }, (_, i) => ({
    x: rowX(back ? count - 1 - i : i),
    y,
    nx: 0,
    ny: back ? 1 : -1,
  }));
}

/** Holes of half a turn clockwise, from angle `from` (degrees). */
function turn(count: number, cx: number, cy: number, r: number, from: number): Mid[] {
  return Array.from({ length: count }, (_, i) => {
    const a = ((from + ((i + 0.5) * 180) / count) * Math.PI) / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) };
  });
}

export function cribbageTrack(target: number): Track {
  const long = target > 61;
  const count = long ? 35 : 25;
  const r = long ? 41 : 36;
  const end = rowX(count - 1);
  const right = end + STEP / 2 + 2;
  const left = LEFT - STEP / 2 - 2;
  const bottom = TOP + 2 * r;
  const middle = TOP + r;
  const mids = [...row(count, TOP, false), ...turn(10, right, middle, r, -90), ...row(count, bottom, true)];
  if (long) mids.push(...turn(5, left, bottom - r / 2, r / 2, 90), ...row(count, middle, false));
  const finish: Hole = long ? { x: end + 16, y: middle } : { x: LEFT - 16, y: bottom };

  const at = (m: Mid, lane: number): Hole => ({ x: m.x + m.nx * lane, y: m.y + m.ny * lane });
  const side = (seat: number) => (seat === 0 ? LANE : -LANE);

  const path = (lane: number) => {
    const arc = (radius: number, x: number, y: number) => `A${radius} ${radius} 0 0 1 ${x} ${y}`;
    const edge = STEP / 2;
    let d = `M${LEFT - edge} ${TOP - lane}H${right}${arc(r + lane, right, bottom + lane)}`;
    if (long) d += `H${left}${arc(r / 2 + lane, left, middle - lane)}H${end + edge}`;
    else d += `H${LEFT - edge}`;
    return d;
  };

  const marks: [Hole, Hole][] = [];
  for (let i = 5; i < mids.length; i += 5) {
    const a = mids[i - 1];
    const b = mids[i];
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nx: (a.nx + b.nx) / 2, ny: (a.ny + b.ny) / 2 };
    marks.push([at(m, LANE * 2), at(m, -LANE * 2)]);
  }

  return {
    width: right + r + LANE * 2 + 8,
    height: bottom + LANE * 2 + 8,
    marks,
    lanes: [path(LANE), path(-LANE)],
    hole: (points, seat) => {
      if (points <= 0) return { x: LEFT - 14, y: TOP - side(seat) };
      return points >= target ? finish : at(mids[points - 1], side(seat));
    },
    start: (seat) => ({ x: LEFT - 25, y: TOP - side(seat) }),
  };
}
