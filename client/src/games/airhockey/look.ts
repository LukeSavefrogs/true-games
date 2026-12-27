import { AH_GOAL_W, AH_H, AH_MALLET_R, AH_PUCK_R, AH_W, type AirHockeyTable } from '@veroplay/shared';

/*
 * How each table and its pieces look, drawn on canvases. `k` is always the
 * pixels of a table unit.
 */

export interface Look {
  /** Background of each half: the bottom one, then the top one. */
  halves: [string, string];
  /** What's painted over the halves. */
  surface: 'dots' | 'grass' | 'stars' | 'wash';
  /** Air holes, grass stripes or stars, depending on the surface. */
  detail: string;
  /** Hockey lines and creases, or a football pitch. */
  markings: 'hockey' | 'soccer';
  lines: string;
  centre: string;
  /** Mallet colours, by seat. */
  mallets: [string, string];
  puck: string;
  /** A football instead of a puck. */
  ball?: boolean;
  /** What's written over it is white. */
  dark?: boolean;
  /** Neon glow around lines and pieces. */
  glow: boolean;
  /** The goal mouths in the rail. */
  goal: string;
  /** What flies off the table at every hit. */
  sparks: { shape: SparkShape; colors: string[] };
}

export type SparkShape = 'dot' | 'shard' | 'blade' | 'star' | 'drop';

export const LOOKS: Record<AirHockeyTable, Look> = {
  ice: {
    halves: ['#f4f9fc', '#f4f9fc'],
    surface: 'dots',
    detail: 'rgba(45, 40, 67, 0.12)',
    markings: 'hockey',
    lines: '#8fb2dd',
    centre: '#e07a8f',
    mallets: ['#e0789c', '#4fb8ad'],
    puck: '#2d2843',
    glow: false,
    goal: '#2d2843',
    sparks: { shape: 'shard', colors: ['#8fb2dd', '#5f8fce', '#c3dcf3'] },
  },
  neon: {
    halves: ['#160f2e', '#160f2e'],
    dark: true,
    surface: 'dots',
    detail: 'rgba(255, 255, 255, 0.08)',
    markings: 'hockey',
    lines: '#3ce7ff',
    centre: '#ff4fd8',
    mallets: ['#ff4fd8', '#3ce7ff'],
    puck: '#fff35c',
    glow: true,
    goal: '#ff4fd8',
    sparks: { shape: 'dot', colors: ['#ff4fd8', '#3ce7ff', '#fff35c'] },
  },
  redblue: {
    halves: ['#fbe1e1', '#dfe8fb'],
    surface: 'dots',
    detail: 'rgba(45, 40, 67, 0.1)',
    markings: 'hockey',
    lines: '#ffffff',
    centre: '#7a6f99',
    mallets: ['#d94848', '#3f6fd1'],
    puck: '#2d2843',
    glow: false,
    goal: '#2d2843',
    sparks: { shape: 'dot', colors: ['#d94848', '#3f6fd1', '#ffffff'] },
  },
  soccer: {
    halves: ['#5fae4f', '#5fae4f'],
    dark: true,
    surface: 'grass',
    detail: '#53a044',
    markings: 'soccer',
    lines: 'rgba(255, 255, 255, 0.9)',
    centre: 'rgba(255, 255, 255, 0.9)',
    mallets: ['#f2c230', '#e8eef7'],
    puck: '#ffffff',
    ball: true,
    glow: false,
    goal: '#f7f7f2',
    sparks: { shape: 'blade', colors: ['#3c8230', '#8fd17c', '#2f6b26'] },
  },
  space: {
    halves: ['#0d1030', '#0d1030'],
    dark: true,
    surface: 'stars',
    detail: '#ffffff',
    markings: 'hockey',
    lines: '#8d7cf2',
    centre: '#f29ad8',
    mallets: ['#ff8a5c', '#5ce1e6'],
    puck: '#ffe08a',
    glow: true,
    goal: '#8d7cf2',
    sparks: { shape: 'star', colors: ['#ffe08a', '#ffffff', '#f29ad8', '#5ce1e6'] },
  },
  watercolor: {
    halves: ['#fbf7f1', '#fbf7f1'],
    surface: 'wash',
    detail: '',
    markings: 'hockey',
    lines: 'rgba(123, 85, 194, 0.55)',
    centre: 'rgba(201, 80, 143, 0.7)',
    mallets: ['#f5a3c9', '#7fd8cf'],
    puck: '#2d2843',
    glow: false,
    goal: '#2d2843',
    sparks: { shape: 'drop', colors: ['#f5a3c9', '#7fd8cf', '#cdb0f0'] },
  },
};

/** The same stars every frame: a fixed pseudo-random sky. */
const STARS = Array.from({ length: 90 }, (_, i) => {
  const r = (n: number) => {
    const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  return { x: r(1) * AH_W, y: r(2) * AH_H, size: 0.002 + r(3) * 0.005, alpha: 0.25 + r(4) * 0.7 };
});

type Ctx = CanvasRenderingContext2D;

const glow = (ctx: Ctx, look: Look, color: string, blur: number) => {
  ctx.shadowColor = look.glow ? color : 'transparent';
  ctx.shadowBlur = look.glow ? blur : 0;
};

/** The empty table, with the half of `seat` at the bottom. */
export function drawTable(ctx: Ctx, look: Look, seat: number, k: number) {
  const W = AH_W * k;
  const H = AH_H * k;
  ctx.fillStyle = look.halves[seat];
  ctx.fillRect(0, H / 2, W, H / 2);
  ctx.fillStyle = look.halves[1 - seat];
  ctx.fillRect(0, 0, W, H / 2);

  surface(ctx, look, k);

  ctx.lineWidth = 0.008 * k;
  if (look.markings === 'soccer') pitch(ctx, look, k);
  else rink(ctx, look, k);

  // Goal mouths, as dark slots in the rail.
  glow(ctx, look, look.goal, 0.04 * k);
  ctx.fillStyle = look.goal;
  const gx = ((AH_W - AH_GOAL_W) / 2) * k;
  const gh = 0.022 * k;
  ctx.fillRect(gx, 0, AH_GOAL_W * k, gh);
  ctx.fillRect(gx, H - gh, AH_GOAL_W * k, gh);
}

/** A mallet seen from above, centred in a box of `size` pixels. */
export function drawMallet(ctx: Ctx, look: Look, seat: number, size: number, k: number) {
  const c = size / 2;
  const color = look.mallets[seat];
  glow(ctx, look, color, 0.05 * k);
  ctx.fillStyle = color;
  circle(ctx, c, c, AH_MALLET_R * k);
  ctx.fill();
  glow(ctx, look, 'transparent', 0);
  ctx.strokeStyle = 'rgba(45, 40, 67, 0.55)';
  ctx.lineWidth = 0.006 * k;
  ctx.stroke();
  // The knob on top.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  circle(ctx, c, c, AH_MALLET_R * 0.5 * k);
  ctx.fill();
  ctx.stroke();
}

/** The puck, or the football, centred in a box of `size` pixels. */
export function drawPuck(ctx: Ctx, look: Look, size: number, k: number) {
  const c = size / 2;
  glow(ctx, look, look.puck, 0.05 * k);
  ctx.fillStyle = look.puck;
  circle(ctx, c, c, AH_PUCK_R * k);
  ctx.fill();
  glow(ctx, look, 'transparent', 0);
  if (look.ball) {
    football(ctx, c, c, AH_PUCK_R * k);
    return;
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 0.005 * k;
  circle(ctx, c, c, AH_PUCK_R * 0.6 * k);
  ctx.stroke();
}

/** A white spark, to be tinted, in a box of `size` pixels. */
export function drawSpark(ctx: Ctx, shape: SparkShape, size: number) {
  const c = size / 2;
  ctx.fillStyle = '#fff';
  if (shape === 'dot' || shape === 'drop') {
    circle(ctx, c, c, shape === 'dot' ? c * 0.6 : c);
    ctx.fill();
    return;
  }
  const points: Record<typeof shape, [number, number][]> = {
    shard: [
      [0.1, 0.35],
      [0.95, 0.5],
      [0.3, 0.8],
    ],
    blade: [
      [0, 0.45],
      [1, 0.35],
      [0.1, 0.65],
    ],
    star: [
      [0.5, 0],
      [0.6, 0.4],
      [1, 0.5],
      [0.6, 0.6],
      [0.5, 1],
      [0.4, 0.6],
      [0, 0.5],
      [0.4, 0.4],
    ],
  };
  ctx.beginPath();
  for (const [x, y] of points[shape]) ctx.lineTo(x * size, y * size);
  ctx.closePath();
  ctx.fill();
}

function circle(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function surface(ctx: Ctx, look: Look, k: number) {
  const W = AH_W * k;
  const H = AH_H * k;
  if (look.surface === 'grass') {
    // Mowing stripes across the pitch.
    ctx.fillStyle = look.detail;
    const band = AH_H / 10;
    for (let i = 0; i < 10; i += 2) ctx.fillRect(0, i * band * k, W, band * k);
  } else if (look.surface === 'stars') {
    ctx.fillStyle = look.detail;
    for (const star of STARS) {
      ctx.globalAlpha = star.alpha;
      ctx.beginPath();
      ctx.arc(star.x * k, star.y * k, star.size * k, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (look.surface === 'wash') {
    // Soft blooms of rose, lavender and mint, as on the app's paper.
    const blooms: [number, number, number, string][] = [
      [0.2, 0.25, 0.55, 'rgba(245, 179, 211, 0.7)'],
      [0.85, 0.75, 0.6, 'rgba(211, 179, 244, 0.65)'],
      [0.25, 1.35, 0.55, 'rgba(149, 228, 220, 0.7)'],
    ];
    for (const [bx, by, r, color] of blooms) {
      const g = ctx.createRadialGradient(bx * k, by * k, 0, bx * k, by * k, r * k);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  } else {
    // Air holes.
    ctx.fillStyle = look.detail;
    const gap = 0.06;
    for (let y = gap / 2; y < AH_H; y += gap) {
      for (let x = gap / 2; x < AH_W; x += gap) {
        ctx.beginPath();
        ctx.arc(x * k, y * k, 0.006 * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** Hockey lines: blue lines, goal creases, centre line and circle. */
function rink(ctx: Ctx, look: Look, k: number) {
  const W = AH_W * k;
  const H = AH_H * k;
  glow(ctx, look, look.lines, 0.03 * k);
  ctx.strokeStyle = look.lines;
  for (const y of [AH_H * 0.3, AH_H * 0.7]) {
    ctx.beginPath();
    ctx.moveTo(0, y * k);
    ctx.lineTo(W, y * k);
    ctx.stroke();
  }
  for (const y of [0, AH_H]) {
    ctx.beginPath();
    ctx.arc(W / 2, y * k, (AH_GOAL_W / 2 + 0.05) * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  glow(ctx, look, look.centre, 0.03 * k);
  ctx.strokeStyle = look.centre;
  ctx.beginPath();
  ctx.moveTo(0, H / 2);
  ctx.lineTo(W, H / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 0.14 * k, 0, Math.PI * 2);
  ctx.stroke();
}

/** A football pitch: halfway line, centre circle, penalty and goal areas, spots and arcs. */
function pitch(ctx: Ctx, look: Look, k: number) {
  const W = AH_W * k;
  const H = AH_H * k;
  const inset = 0.03;
  ctx.strokeStyle = look.lines;
  ctx.fillStyle = look.lines;
  ctx.strokeRect(inset * k, inset * k, (AH_W - 2 * inset) * k, (AH_H - 2 * inset) * k);
  ctx.beginPath();
  ctx.moveTo(inset * k, H / 2);
  ctx.lineTo(W - inset * k, H / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 0.15 * k, 0, Math.PI * 2);
  ctx.stroke();
  const spot = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x * k, y * k, 0.01 * k, 0, Math.PI * 2);
    ctx.fill();
  };
  spot(AH_W / 2, AH_H / 2);
  for (const end of [0, 1]) {
    // From the goal line inwards: down at the top end, up at the bottom one.
    const dir = end === 0 ? 1 : -1;
    const line = end === 0 ? inset : AH_H - inset;
    const box = (w: number, d: number) =>
      ctx.strokeRect(((AH_W - w) / 2) * k, (dir > 0 ? line : line - d) * k, w * k, d * k);
    box(0.62, 0.26);
    box(0.32, 0.1);
    const spotY = line + dir * 0.18;
    spot(AH_W / 2, spotY);
    // The arc outside the penalty area.
    const start = Math.acos(0.08 / 0.13);
    ctx.beginPath();
    if (dir > 0) ctx.arc(W / 2, spotY * k, 0.13 * k, start, Math.PI - start);
    else ctx.arc(W / 2, spotY * k, 0.13 * k, Math.PI + start, -start);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a] of [
    [inset, inset, 0],
    [AH_W - inset, inset, Math.PI / 2],
    [AH_W - inset, AH_H - inset, Math.PI],
    [inset, AH_H - inset, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx * k, cy * k, 0.035 * k, a, a + Math.PI / 2);
    ctx.stroke();
  }
}

/** Black patches on the white ball. */
function football(ctx: Ctx, x: number, y: number, r: number) {
  const pentagon = (cx: number, cy: number, size: number, turn: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = turn + (i * 2 * Math.PI) / 5;
      ctx.lineTo(cx + Math.cos(a) * size, cy + Math.sin(a) * size);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#2d2843';
  pentagon(x, y, r * 0.38, 0);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 5 + (i * 2 * Math.PI) / 5;
    pentagon(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, r * 0.3, a);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(45, 40, 67, 0.6)';
  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}
