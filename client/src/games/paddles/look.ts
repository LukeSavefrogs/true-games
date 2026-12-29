import type { PaddlesPower, PaddlesTheme } from '@veroplay/shared';
import { drawSign } from '../brickbreaker/look';

/*
 * How each field and its pieces look, drawn on canvases. The field is 360 x 540
 * units; a piece gets a box of its size in the rules, and may paint its shadow
 * or its glow up to `PAD` units around it.
 */

type Ctx = CanvasRenderingContext2D;

export const PAD = 14;
/** The box of a score, which is painted from its centre. */
export const SCORE = { w: 130, h: 84 };

export interface Look {
  id: PaddlesTheme;
  /** The colour of each player next to their name: the near one, then the far one. */
  colors: [string, string];
  /** Where the ball is about to go. */
  serve: number;
  field: (ctx: Ctx, w: number, h: number) => void;
  /** Coloured sheets over everything white on the field. */
  film?: (ctx: Ctx, w: number, h: number) => void;
  /** Painted last, over the pieces. */
  glass?: (ctx: Ctx, w: number, h: number) => void;
  /** Centre of the score of the near player, then of the far one. */
  scoreAt: [{ x: number; y: number }, { x: number; y: number }];
  score: (ctx: Ctx, n: number) => void;
  /** `end` is 0 for the near paddle, 1 for the far one. */
  paddle: (ctx: Ctx, w: number, h: number, end: number) => void;
  ball: (ctx: Ctx, size: number, fast: boolean) => void;
  block: (ctx: Ctx, w: number, h: number) => void;
  power: (ctx: Ctx, size: number, kind: PaddlesPower) => void;
}

/** The same grains every time: a fixed pseudo-random number from 0 to 1. */
const grain = (i: number, n: number) => {
  const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function disc(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/* ---- Clay court ---- */

const CHALK = '#fbeee0';
const GREEN = '#0e4a3a';
const SHADE = 'rgba(74, 18, 32, 0.42)';

/** The digits, each in a box of 44 x 70. */
const STROKES = [
  'M22 4C4 4 2 66 21 66C41 66 42 4 22 4',
  'M10 18L24 4L24 66',
  'M6 18C8 0 40 0 36 22C34 38 12 50 5 65L38 65',
  'M7 8C24 -2 40 8 34 22C31 31 20 32 17 32C34 32 42 44 34 57C27 69 10 67 5 58',
  'M28 4L5 46L39 46M30 30L30 67',
  'M36 5L11 5L8 32C24 24 40 34 37 49C34 67 14 70 5 58',
  'M32 4C14 14 4 36 7 52C11 70 36 68 37 50C37 34 16 32 8 46',
  'M5 5L38 5C28 22 20 42 17 66',
  'M22 32C6 28 6 4 22 4C38 4 38 28 22 32C2 36 2 66 22 66C42 66 42 36 22 32',
  'M36 24C28 38 7 36 7 20C8 0 33 0 37 18C40 36 30 56 12 66',
];

const clay: Look = {
  id: 'clay',
  colors: ['#d28d42', '#2b8a69'],
  serve: 0xfbeee0,

  field(ctx, w, h) {
    ctx.fillStyle = '#c65a31';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(110, 38, 18, 0.2)' : 'rgba(255, 190, 140, 0.2)';
      ctx.fillRect(grain(i, 1) * w, grain(i, 2) * h, 1 + grain(i, 3) * 2, 1);
    }
    // Left by the brush.
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255, 205, 165, 0.06)';
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(-10, y);
      ctx.quadraticCurveTo(w / 2, y + 20, w + 10, y);
      ctx.stroke();
    }
    ctx.strokeStyle = CHALK;
    ctx.lineWidth = 3.6;
    ctx.strokeRect(22, 47, w - 44, h - 94);
    ctx.beginPath();
    for (const x of [56, w - 56]) {
      ctx.moveTo(x, 47);
      ctx.lineTo(x, h - 47);
    }
    for (const y of [155, h - 155]) {
      ctx.moveTo(56, y);
      ctx.lineTo(w - 56, y);
    }
    ctx.moveTo(w / 2, 155);
    ctx.lineTo(w / 2, h - 155);
    for (const [from, to] of [
      [47, 56],
      [h - 47, h - 56],
    ]) {
      ctx.moveTo(w / 2, from);
      ctx.lineTo(w / 2, to);
    }
    ctx.stroke();
    // The shade of the stand, late in the afternoon.
    ctx.fillStyle = 'rgba(74, 18, 32, 0.3)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(135, 0);
    ctx.lineTo(0, 297);
    ctx.fill();
    net(ctx, w, h / 2);
  },

  scoreAt: [
    { x: 243, y: 434 },
    { x: 117, y: 106 },
  ],
  score(ctx, n) {
    const digits = [...String(n)].map(Number);
    ctx.scale(0.62, 0.62);
    ctx.translate((-digits.length * 50) / 2 + 3, -35);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = CHALK;
    for (const d of digits) {
      ctx.stroke(new Path2D(STROKES[d]));
      ctx.translate(50, 0);
    }
  },

  paddle(ctx, w, h, end) {
    const shape = (x: number, y: number) => box(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = SHADE;
    shape(8, 7);
    ctx.fill();
    const wood = ctx.createLinearGradient(0, 0, 0, h);
    wood.addColorStop(0, '#f3c37c');
    wood.addColorStop(0.45, '#d28d42');
    wood.addColorStop(1, '#8a4c1f');
    ctx.fillStyle = wood;
    shape(0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 42, 14, 0.6)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (const y of [h * 0.35, h * 0.7]) {
      ctx.moveTo(5, y);
      ctx.lineTo(w - 5, y);
    }
    ctx.stroke();
    ctx.fillStyle = end === 0 ? CHALK : GREEN;
    for (const at of [0.17, 0.83]) ctx.fillRect(w * at - 4.5, 0, 9, h);
    ctx.strokeStyle = '#4a1220';
    shape(0, 0);
    ctx.stroke();
  },

  ball(ctx, size, fast) {
    const r = size / 2;
    ctx.save();
    disc(ctx, r, r, r);
    ctx.fillStyle = fast ? '#ffb52e' : '#dcf046';
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = '#fffff0';
    ctx.lineWidth = 1.7;
    for (const x of [-0.1, 2.1]) {
      disc(ctx, x * r, r, r);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(74, 60, 10, 0.6)';
    ctx.lineWidth = 0.9;
    disc(ctx, r, r, r);
    ctx.stroke();
  },

  block(ctx, w, h) {
    ctx.fillStyle = SHADE;
    ctx.fillRect(8, 6, w, h);
    ctx.fillStyle = GREEN;
    box(ctx, 0, 0, w, h, 3);
    ctx.fill();
    // A bench: its boards go along the longer side.
    ctx.fillStyle = '#1f7458';
    const short = Math.min(w, h);
    const boards = Math.round(short / 6.5);
    const each = short / boards;
    for (let i = 0; i < boards; i++) {
      if (w >= h) ctx.fillRect(2, i * each + 1.1, w - 4, each - 2.2);
      else ctx.fillRect(i * each + 1.1, 2, each - 2.2, h - 4);
    }
  },

  power(ctx, size, kind) {
    const c = size / 2;
    ctx.fillStyle = SHADE;
    disc(ctx, c + 5, c + 5, c - 1);
    ctx.fill();
    ctx.fillStyle = CHALK;
    disc(ctx, c, c, c);
    ctx.fill();
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = size * 0.07;
    disc(ctx, c, c, c * 0.84);
    ctx.stroke();
    sign(ctx, size, kind, GREEN, 0.95);
  },
};

/** The net, with its shade on the clay. */
function net(ctx: Ctx, w: number, y: number) {
  ctx.fillStyle = 'rgba(74, 18, 32, 0.35)';
  ctx.fillRect(7, y + 3, w - 7, 10);
  ctx.strokeStyle = 'rgba(30, 22, 28, 0.55)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let x = 7; x < w - 7; x += 4.5) {
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x + 4.5, y + 4);
    ctx.moveTo(x + 4.5, y - 3);
    ctx.lineTo(x, y + 4);
  }
  ctx.stroke();
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(5, y - 5, w - 10, 3.6);
  ctx.fillRect(w / 2 - 1.8, y - 4, 3.6, 8);
  ctx.fillStyle = GREEN;
  for (const x of [6, w - 6]) {
    disc(ctx, x, y - 2, 5.4);
    ctx.fill();
  }
}

/** The sign of a power-up, in the middle of its box. */
function sign(ctx: Ctx, size: number, kind: PaddlesPower, color: string, scale: number) {
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale((size / 30) * scale, (size / 30) * scale);
  drawSign(ctx, 0, 0, kind, color);
  ctx.restore();
}

/* ---- Old TV: everything is white, and the film gives it its colours ---- */

/** Which of the seven bars of a digit are lit: across the top, two uprights, the middle, two uprights, the bottom. */
const BARS = [
  '1110111',
  '0010010',
  '1011101',
  '1011011',
  '0111010',
  '1101011',
  '1101111',
  '1010010',
  '1111111',
  '1111011',
];

/** Lights up what is painted next. Shadows don't follow the scale of the canvas. */
function halo(ctx: Ctx, blur: number) {
  ctx.shadowColor = 'rgba(255, 255, 255, 0.75)';
  ctx.shadowBlur = blur * ctx.getTransform().a;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
}

const crt: Look = {
  id: 'crt',
  colors: ['#4fb4ff', '#ff7a3d'],
  serve: 0xffffff,

  field(ctx, w, h) {
    ctx.fillStyle = '#1d1f22';
    ctx.fillRect(0, 0, w, h);
    halo(ctx, 5);
    for (let x = 7; x < w; x += 21.6) ctx.fillRect(x, h / 2 - 2.5, 11, 5);
  },
  film(ctx, w, h) {
    for (const [y, height, color] of [
      [0, 52, '#ff7a3d'],
      [52, 166, '#ffc24a'],
      [218, 104, '#f4f2df'],
      [322, 166, '#57dfa6'],
      [488, 52, '#4fb4ff'],
    ] as const) {
      ctx.fillStyle = color;
      ctx.fillRect(0, y, w, Math.min(height, h - y));
    }
  },
  glass(ctx, w, h) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
    const dark = ctx.createRadialGradient(w / 2, h / 2, 207, w / 2, h / 2, 360);
    dark.addColorStop(0, 'rgba(0, 0, 0, 0)');
    dark.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w, h);
    const shine = ctx.createLinearGradient(0, 0, 190, 234);
    shine.addColorStop(0, 'rgba(255, 255, 255, 0.13)');
    shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.moveTo(16, 36);
    ctx.quadraticCurveTo(18, 14, 45, 13);
    ctx.lineTo(261, 11);
    ctx.quadraticCurveTo(81, 81, 14, 297);
    ctx.fill();
    // The case around the screen, whose sides are a little round.
    ctx.fillStyle = '#1a120d';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.moveTo(20, 4);
    ctx.quadraticCurveTo(w / 2, -2, w - 20, 4);
    ctx.quadraticCurveTo(w - 4, 5, w - 3, 22);
    ctx.quadraticCurveTo(w + 1, h / 2, w - 3, h - 22);
    ctx.quadraticCurveTo(w - 4, h - 5, w - 20, h - 4);
    ctx.quadraticCurveTo(w / 2, h + 2, 20, h - 4);
    ctx.quadraticCurveTo(4, h - 5, 3, h - 22);
    ctx.quadraticCurveTo(-1, h / 2, 3, 22);
    ctx.quadraticCurveTo(4, 5, 20, 4);
    ctx.fill('evenodd');
  },

  scoreAt: [
    { x: 180, y: 394 },
    { x: 180, y: 146 },
  ],
  score(ctx, n) {
    const digits = [...String(n)].map(Number);
    ctx.globalAlpha = 0.7;
    halo(ctx, 5);
    ctx.translate((-digits.length * 50 + 12) / 2, -34);
    for (const d of digits) {
      // In one path, or the bars show where they cross.
      ctx.beginPath();
      [
        [0, 0, 38, 8],
        [0, 0, 8, 38],
        [30, 0, 8, 38],
        [0, 30, 38, 8],
        [0, 30, 8, 38],
        [30, 30, 8, 38],
        [0, 60, 38, 8],
      ].forEach(([x, y, w, h], i) => {
        // A one is only its right side: in the middle, alone.
        if (BARS[d][i] === '1') ctx.rect(d === 1 ? x - 15 : x, y, w, h);
      });
      ctx.fill();
      ctx.translate(50, 0);
    }
  },

  paddle(ctx, w, h) {
    halo(ctx, 6);
    ctx.fillRect(0, 0, w, h);
  },
  ball(ctx, size) {
    halo(ctx, 6);
    ctx.fillRect(0, 0, size, size);
  },
  block(ctx, w, h) {
    halo(ctx, 4);
    const columns = Math.round(w / 9);
    const rows = Math.round(h / 9);
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        ctx.fillRect((i * w) / columns + 0.8, (j * h) / rows + 0.8, w / columns - 1.6, h / rows - 1.6);
      }
    }
  },
  power(ctx, size, kind) {
    // Dark inside, so the lines of the field don't cross the sign.
    ctx.fillStyle = '#1d1f22';
    ctx.fillRect(2, 2, size - 4, size - 4);
    halo(ctx, 5);
    ctx.lineWidth = size * 0.09;
    ctx.strokeRect(size * 0.08, size * 0.08, size * 0.84, size * 0.84);
    sign(ctx, size, kind, '#fff', 1.1);
  },
};

/* ---- Classic: only black, white and squares ---- */

/** 3 x 5 squares for each digit, a row after the other. */
const DIGITS = [
  '111101101101111',
  '010010010010010',
  '111001111100111',
  '111001111001111',
  '101101111001001',
  '111100111001111',
  '111100111101111',
  '111001001001001',
  '111101111101111',
  '111101111001111',
];

/** 8 x 8 squares for each power-up. */
const ICONS: Record<PaddlesPower, string> = {
  wide: '0000000000100100010000101111111111111111010000100010010000000000',
  narrow: '0000000001000010001001001110011111100111001001000100001000000000',
  fast: '0000000010001000010001000010001000100010010001001000100000000000',
  multi: '0001100000011000000000000000000011000011110000110000000000000000',
};

/** Paints the squares that are on, in rows of `columns`, `k` units each. */
function squares(ctx: Ctx, bits: string, columns: number, x: number, y: number, k: number) {
  // In one path, so no thin line shows between two of them.
  ctx.beginPath();
  [...bits].forEach((bit, i) => {
    if (bit === '1') ctx.rect(x + (i % columns) * k, y + Math.floor(i / columns) * k, k, k);
  });
  ctx.fill();
}

const classic: Look = {
  id: 'classic',
  colors: ['#8b8b93', '#8b8b93'],
  serve: 0xffffff,

  field(ctx, w, h) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    // None in the middle, where the ball waits for the serve.
    for (let x = 13.5; x < w; x += 18) if (x !== (w - 9) / 2) ctx.fillRect(x, h / 2 - 2, 9, 4);
  },

  scoreAt: [
    { x: 180, y: 405 },
    { x: 180, y: 135 },
  ],
  score(ctx, n) {
    ctx.fillStyle = '#fff';
    const digits = [...String(n)].map(Number);
    digits.forEach((d, i) => squares(ctx, DIGITS[d], 3, (-digits.length * 56 + 14) / 2 + i * 56, -35, 14));
  },

  paddle(ctx, w, h) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
  },
  ball(ctx, size) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
  },
  block(ctx, w, h) {
    // Only the outline, not to be taken for a paddle.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#000';
    ctx.fillRect(3.6, 3.6, w - 7.2, h - 7.2);
  },
  power(ctx, size, kind) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000';
    squares(ctx, ICONS[kind], 8, size * 0.2, size * 0.2, size * 0.075);
  },
};

const LOOKS: Record<PaddlesTheme, Look> = { clay, crt, classic };

/** Games started before the themes have none. */
export const lookOf = (theme: PaddlesTheme): Look => LOOKS[theme] ?? clay;
