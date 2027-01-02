import { BB_STEEL, type BrickDrop, bbIsMalus } from '@veroplay/shared';

/*
 * How the field and its pieces look in each theme, drawn on canvases shared by
 * the game, its rules and the choice of the theme. A piece never paints out of
 * its box: the game takes the size of the box for the size of the piece.
 */

type Ctx = CanvasRenderingContext2D;
type Paint = (ctx: Ctx, w: number, h: number) => void;

export const BRICK_THEMES = ['watercolor', 'site', 'arcade', 'toys'] as const;
export type BrickTheme = (typeof BRICK_THEMES)[number];

export interface Look {
  /** What is behind the pieces, drawn once under the game: without it, the paper of the page. */
  field?: Paint;
  /** A brick with `left` hits left. */
  brick: (ctx: Ctx, w: number, h: number, left: number) => void;
  paddle: Paint;
  ball: (ctx: Ctx, size: number) => void;
  fireBall: (ctx: Ctx, size: number) => void;
  /** What a brick drops: a malus is always a red box, not to be taken for a power-up. */
  drop: (ctx: Ctx, w: number, h: number, drop: BrickDrop) => void;
  /** The dots of the assisted aim. */
  aim: number;
  /** A broken brick falls to pieces (see SHARDS) in a cloud of this colour, instead of fading out. */
  dust?: string;
}

/** The pieces of a broken brick: their corners, as shares of its width and height. */
export const SHARDS: readonly (readonly (readonly [number, number])[])[] = (() => {
  // Where the cracks meet: at the sides, and inside.
  const [left, right] = [
    [0, 0.6],
    [1, 0.4],
  ] as const;
  const [top1, top2] = [
    [0.3, 0],
    [0.68, 0],
  ] as const;
  const [low1, low2] = [
    [0.22, 1],
    [0.57, 1],
  ] as const;
  const [in1, in2] = [
    [0.35, 0.47],
    [0.7, 0.6],
  ] as const;
  return [
    [[0, 0], top1, in1, left],
    [left, in1, low1, [0, 1]],
    [top1, top2, in2, in1],
    [in1, in2, low2, low1],
    [top2, [1, 0], right, in2],
    [in2, right, [1, 1], low2],
  ];
})();

/** One piece of a brick, where it is in the whole one. */
export function drawShard(ctx: Ctx, w: number, h: number, look: Look, left: number, shard: number) {
  ctx.save();
  const edge = new Path2D();
  for (const [x, y] of SHARDS[shard]) edge.lineTo(x * w, y * h);
  edge.closePath();
  ctx.clip(edge);
  look.brick(ctx, w, h, left);
  // The broken edge.
  ctx.strokeStyle = 'rgba(50, 14, 6, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke(edge);
  ctx.restore();
}

/* ---- Watercolor: soft washes with a darker rim, on the light and the dark paper ---- */

const BRICK_COLORS: Record<number, string> = {
  1: '#8fd0c6',
  2: '#f0a3c2',
  3: '#a88fdc',
  [BB_STEEL]: '#9aa0ae',
};

const DROP_COLORS: Record<BrickDrop, string> = {
  wide: '#7fb4e6',
  multi: '#f2b48a',
  slow: '#9ccb82',
  fire: '#f6d052',
  aim: '#cdb0f0',
  life: '#ec7f9f',
  narrow: '#b8434f',
  fast: '#b8434f',
  freeze: '#b8434f',
};

const INK = '#4b4164';
const PAPER = '#fffaf3';

/** A rounded box washed with a color: lighter at its top left, darker at the rim. */
function wash(ctx: Ctx, w: number, h: number, r: number, color: string) {
  ctx.beginPath();
  ctx.roundRect(0.75, 0.75, w - 1.5, h - 1.5, r);
  ctx.fillStyle = color;
  ctx.fill();
  const light = ctx.createRadialGradient(w * 0.25, h * 0.2, 0, w * 0.25, h * 0.2, w * 0.6);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = light;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** A brick with `left` hits left: a dot for each hit after the first, rivets for steel. */
function drawBrick(ctx: Ctx, w: number, h: number, left: number) {
  wash(ctx, w, h, 4, BRICK_COLORS[left]);
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.6;
  const dot = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (left === BB_STEEL) {
    for (const x of [5, w - 5]) for (const y of [5, h - 5]) dot(x, y, 1.3);
    ctx.fillRect(10, h / 2 - 0.6, w - 20, 1.2);
  } else {
    for (let i = 1; i < left; i++) dot(w / 2 + (i - left / 2) * 8, h / 2, 2);
  }
  ctx.globalAlpha = 1;
}

const drawPaddle = (ctx: Ctx, w: number, h: number) => wash(ctx, w, h, h / 2, '#b79be8');

function drawBall(ctx: Ctx, size: number) {
  wash(ctx, size, size, size / 2, '#f7cf6b');
}

/** A ball on fire: a hot rim around a bright heart. */
function drawFireBall(ctx: Ctx, size: number) {
  const c = size / 2;
  wash(ctx, size, size, c, '#e8502e');
  const heart = ctx.createRadialGradient(c, c, 0, c, c, c * 0.8);
  heart.addColorStop(0, '#fff3b0');
  heart.addColorStop(0.5, '#ffb13d');
  heart.addColorStop(1, 'rgba(255, 140, 50, 0)');
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.8, 0, Math.PI * 2);
  ctx.fill();
}

/** What a brick drops, with its sign: a power-up is a colored pill, a malus a red box with a light sign. */
function drawDrop(ctx: Ctx, w: number, h: number, drop: BrickDrop) {
  const malus = bbIsMalus(drop);
  wash(ctx, w, h, malus ? 3 : h / 2, DROP_COLORS[drop]);
  drawSign(ctx, w / 2, h / 2, drop, malus ? PAPER : INK);
}

/** The sign of a drop, centred in (x, y) and about 14 units wide. */
export function drawSign(ctx: Ctx, x: number, y: number, drop: BrickDrop, color = INK) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (drop === 'wide') {
    // An arrow with two heads.
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.moveTo(x - 4, y - 3);
    ctx.lineTo(x - 7, y);
    ctx.lineTo(x - 4, y + 3);
    ctx.moveTo(x + 4, y - 3);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x + 4, y + 3);
    ctx.stroke();
  } else if (drop === 'narrow') {
    // Two arrows, one against the other.
    for (const side of [-1, 1]) {
      ctx.moveTo(x + side * 9, y);
      ctx.lineTo(x + side * 2.5, y);
      ctx.moveTo(x + side * 5.5, y - 3);
      ctx.lineTo(x + side * 2.5, y);
      ctx.lineTo(x + side * 5.5, y + 3);
    }
    ctx.stroke();
  } else if (drop === 'fast') {
    // Fast forward.
    for (const dx of [-5, 1]) {
      ctx.moveTo(x + dx, y - 4);
      ctx.lineTo(x + dx + 4.5, y);
      ctx.lineTo(x + dx, y + 4);
    }
    ctx.stroke();
  } else if (drop === 'freeze') {
    // A snowflake.
    for (const turn of [0, 1, 2]) {
      const dx = Math.sin((turn * Math.PI) / 3) * 5.5;
      const dy = Math.cos((turn * Math.PI) / 3) * 5.5;
      ctx.moveTo(x - dx, y - dy);
      ctx.lineTo(x + dx, y + dy);
    }
    ctx.stroke();
  } else if (drop === 'multi') {
    for (const dx of [-6, 0, 6]) {
      ctx.moveTo(x + dx + 2.2, y);
      ctx.arc(x + dx, y, 2.2, 0, Math.PI * 2);
    }
    ctx.fill();
  } else if (drop === 'fire') {
    // A flame.
    ctx.moveTo(x + 0.5, y - 6.5);
    ctx.bezierCurveTo(x + 1, y - 3, x + 5, y - 1.5, x + 4.5, y + 2);
    ctx.bezierCurveTo(x + 4, y + 6.5, x - 4, y + 6.5, x - 4.5, y + 2);
    ctx.bezierCurveTo(x - 4.7, y, x - 3.5, y - 1.5, x - 2.5, y - 2.5);
    ctx.bezierCurveTo(x - 2, y - 1.5, x - 1.5, y - 1, x - 1, y - 1);
    ctx.bezierCurveTo(x - 1, y - 3, x - 0.8, y - 5, x + 0.5, y - 6.5);
    ctx.fill();
  } else if (drop === 'aim') {
    // A crosshair.
    ctx.arc(x, y, 3.8, 0, Math.PI * 2);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      ctx.moveTo(x + dx * 2, y + dy * 2);
      ctx.lineTo(x + dx * 6.2, y + dy * 6.2);
    }
    ctx.stroke();
  } else if (drop === 'slow') {
    // A clock.
    ctx.arc(x, y, 5.2, 0, Math.PI * 2);
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 2.4, y + 1.2);
    ctx.stroke();
  } else {
    // A heart.
    ctx.moveTo(x, y + 5);
    ctx.bezierCurveTo(x - 9, y - 1, x - 4, y - 7, x, y - 2.5);
    ctx.bezierCurveTo(x + 4, y - 7, x + 9, y - 1, x, y + 5);
    ctx.fill();
  }
}

const watercolor: Look = {
  brick: drawBrick,
  paddle: drawPaddle,
  ball: drawBall,
  fireBall: drawFireBall,
  drop: drawDrop,
  aim: 0x8f6fd0,
};

/** The same grains every time: a fixed pseudo-random number from 0 to 1. */
const grain = (i: number, n: number) => {
  const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function disc(ctx: Ctx, x: number, y: number, r: number, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function box(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[],
  color: string | CanvasGradient,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** A shiny ball, lit from its top left. */
function sphere(ctx: Ctx, size: number, light: string, color: string, dark: string) {
  const r = size / 2;
  const shade = ctx.createRadialGradient(r * 0.7, r * 0.6, 0, r, r, r * 1.15);
  shade.addColorStop(0, light);
  shade.addColorStop(0.4, color);
  shade.addColorStop(1, dark);
  disc(ctx, r, r, r, shade);
}

/** A drop in the colours of its theme: a pill, or the red box of a malus. */
const capsule =
  (color: string, ink: string, edge: string): Look['drop'] =>
  (ctx, w, h, drop) => {
    const malus = bbIsMalus(drop);
    box(ctx, 0.75, 0.75, w - 1.5, h - 1.5, malus ? 3 : h / 2, malus ? '#b8323f' : color);
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawSign(ctx, w / 2, h / 2, drop, malus ? PAPER : ink);
  };

/* ---- Building site: baked bricks, iron beams and a wrecking ball ---- */

const CLAY: Record<number, string> = { 1: '#e08a5b', 2: '#c4562f', 3: '#8a2f22' };

const site: Look = {
  field(ctx, w, h) {
    // A wall of concrete blocks, light enough for the dark ball.
    ctx.fillStyle = '#aeb8ba';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row * 26 < h; row++) {
      for (let x = row % 2 ? -30 : 0; x < w; x += 60) {
        const tone = grain(x, row);
        ctx.fillStyle = tone > 0.5 ? `rgba(255, 255, 255, ${tone * 0.07})` : `rgba(20, 30, 40, ${0.07 - tone * 0.1})`;
        ctx.fillRect(x + 1.5, row * 26 + 1.5, 57, 23);
      }
    }
    // The tape of the site, where the balls are lost.
    ctx.fillStyle = '#2b2f33';
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillStyle = '#f2b51d';
    for (let x = -14; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, h - 12);
      ctx.lineTo(x + 14, h - 12);
      ctx.lineTo(x + 26, h);
      ctx.lineTo(x + 12, h);
      ctx.fill();
    }
  },
  brick(ctx, w, h, left) {
    if (left === BB_STEEL) {
      // A beam.
      ctx.fillStyle = '#39434a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#a3b0b8';
      ctx.fillRect(0, 0, w, 3.5);
      ctx.fillRect(0, h - 3.5, w, 3.5);
      for (const x of [7, w / 2, w - 7]) disc(ctx, x, h / 2, 1.5, '#a3b0b8');
      return;
    }
    // The mortar shows around it.
    ctx.fillStyle = '#d9cfc0';
    ctx.fillRect(0, 0, w, h);
    box(ctx, 0.9, 0.9, w - 1.8, h - 1.8, 1.5, CLAY[left]);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(60, 15, 8, 0.28)' : 'rgba(255, 215, 180, 0.28)';
      ctx.fillRect(1.5 + grain(i, left) * (w - 5), 1.5 + grain(i, left + 4) * (h - 4.5), 2, 1.2);
    }
    for (let i = 1; i < left; i++) box(ctx, w / 2 + (i - left / 2) * 10 - 3, h / 2 - 3, 6, 6, 1.5, '#3d0f08');
  },
  paddle(ctx, w, h) {
    // A plank with its ends painted.
    const wood = ctx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#f0c688');
    wood.addColorStop(1, '#b47b3a');
    box(ctx, 0, 0, w, h, 2, wood);
    ctx.strokeStyle = 'rgba(95, 55, 20, 0.55)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (const y of [h / 3, (h * 2) / 3]) {
      ctx.moveTo(10, y);
      ctx.bezierCurveTo(w * 0.35, y - 2, w * 0.6, y + 2, w - 10, y);
    }
    ctx.stroke();
    box(ctx, 0, 0, 7, h, [2, 0, 0, 2], '#d8412f');
    box(ctx, w - 7, 0, 7, h, [0, 2, 2, 0], '#d8412f');
  },
  ball: (ctx, size) => sphere(ctx, size, '#cfd8dd', '#59646b', '#1e2529'),
  fireBall: (ctx, size) => sphere(ctx, size, '#fff3b0', '#ff8a2b', '#c22a12'),
  drop: capsule('#ffd23f', '#3a2a08', '#3a2a08'),
  aim: 0x2b2f33,
  dust: '#b9693f',
};

/* ---- Arcade: flat blocks on black, as in the first cabinets ---- */

const BLOCKS: Record<number, string> = { 1: '#e6c935', 2: '#2fa84a', 3: '#d2402e', [BB_STEEL]: '#8f8f8f' };
const BLACK = '#050506';

/** A square ball, a little smaller than its box so its corners don't stick out too much. */
function squareBall(ctx: Ctx, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(1, 1, size - 2, size - 2);
}

const arcade: Look = {
  field(ctx, w, h) {
    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#8f8f8f';
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, 0, 1.5, h);
    ctx.fillRect(w - 1.5, 0, 1.5, h);
  },
  brick(ctx, w, h, left) {
    ctx.fillStyle = BLOCKS[left];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = BLACK;
    if (left === BB_STEEL) for (let i = 0; i < 4; i++) ctx.fillRect(4.5 + i * 8, h / 2 - 2.5, 4, 5);
    else for (let i = 1; i < left; i++) ctx.fillRect(w / 2 + (i - left / 2) * 9 - 2, h / 2 - 2, 4, 4);
  },
  paddle(ctx, w, h) {
    ctx.fillStyle = '#3fa0e8';
    ctx.fillRect(0, 0, w, h);
  },
  ball: (ctx, size) => squareBall(ctx, size, '#fff'),
  fireBall(ctx, size) {
    squareBall(ctx, size, '#ff7a1f');
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(size / 2 - 3, size / 2 - 3, 6, 6);
  },
  drop(ctx, w, h, drop) {
    const malus = bbIsMalus(drop);
    ctx.fillStyle = malus ? '#d2402e' : '#fff';
    ctx.fillRect(0, 0, w, h);
    drawSign(ctx, w / 2, h / 2, drop, malus ? '#fff' : BLACK);
  },
  aim: 0xb4b4bc,
};

/* ---- Toy bricks: a stud for each hit, on a green baseplate ---- */

/** The top of each brick, and its side in the shade. */
const PLASTIC: Record<number, [string, string]> = {
  1: ['#ffd43b', '#d09c08'],
  2: ['#2f7fe0', '#1a57a8'],
  3: ['#e33b34', '#a01d1a'],
  [BB_STEEL]: ['#9299a3', '#5c636d'],
};

function stud(ctx: Ctx, x: number, y: number, r: number, [top, side]: [string, string]) {
  disc(ctx, x, y + 0.8, r, side);
  disc(ctx, x, y - 0.4, r, top);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(x, y - 0.4, r - 1, 3.3, 4.9);
  ctx.stroke();
}

function plastic(ctx: Ctx, w: number, h: number, r: number, [top, side]: [string, string]) {
  box(ctx, 0, 0, w, h, r, side);
  box(ctx, 0, 0, w, h - 2.2, r, top);
}

const toys: Look = {
  field(ctx, w, h) {
    ctx.fillStyle = '#6fb75e';
    ctx.fillRect(0, 0, w, h);
    for (let y = 10; y < h; y += 20) {
      for (let x = 10; x < w; x += 20) {
        disc(ctx, x + 0.8, y + 1.4, 6, 'rgba(35, 95, 35, 0.25)');
        disc(ctx, x, y, 6, '#78c067');
      }
    }
  },
  brick(ctx, w, h, left) {
    const colors = PLASTIC[left];
    plastic(ctx, w, h, 2, colors);
    if (left === BB_STEEL) {
      // Two screws in place of the studs.
      for (const x of [9, w - 9]) {
        ctx.fillStyle = colors[1];
        ctx.fillRect(x - 4, h / 2 - 2, 8, 2);
        ctx.fillRect(x - 1, h / 2 - 5, 2, 8);
      }
      return;
    }
    for (let i = 0; i < left; i++) stud(ctx, w / 2 + (i - (left - 1) / 2) * 11.5, h / 2 - 1, 4.2, colors);
  },
  paddle(ctx, w, h) {
    const white: [string, string] = ['#f7f8f9', '#aeb6be'];
    plastic(ctx, w, h, 3, white);
    const studs = Math.floor((w - 6) / 12);
    for (let i = 0; i < studs; i++) stud(ctx, w / 2 + (i - (studs - 1) / 2) * 12, h / 2 - 1, 3.3, white);
  },
  ball: (ctx, size) => sphere(ctx, size, '#ffffff', '#8b4bd8', '#4f2390'),
  fireBall: (ctx, size) => sphere(ctx, size, '#fff7b0', '#ff9320', '#c8200f'),
  drop: capsule('#ffffff', '#1a57a8', '#3d434b'),
  aim: 0xffffff,
};

export const LOOKS: Record<BrickTheme, Look> = { watercolor, site, arcade, toys };
