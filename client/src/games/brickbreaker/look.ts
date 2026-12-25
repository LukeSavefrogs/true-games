import { BB_STEEL, type BrickPower } from '@veroplay/shared';

/*
 * How the pieces look: soft watercolor washes with a darker rim, drawn on
 * small canvases shared by the game and its rules. The colors read well on
 * the light and the dark field.
 */

export const BRICK_COLORS: Record<number, string> = {
  1: '#8fd0c6',
  2: '#f0a3c2',
  3: '#a88fdc',
  [BB_STEEL]: '#9aa0ae',
};

export const POWER_COLORS: Record<BrickPower, string> = {
  wide: '#7fb4e6',
  multi: '#f2b48a',
  slow: '#9ccb82',
  life: '#ec7f9f',
};

const INK = '#4b4164';

type Ctx = CanvasRenderingContext2D;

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
export function drawBrick(ctx: Ctx, w: number, h: number, left: number) {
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

export const drawPaddle = (ctx: Ctx, w: number, h: number) => wash(ctx, w, h, h / 2, '#b79be8');

export function drawBall(ctx: Ctx, size: number) {
  wash(ctx, size, size, size / 2, '#f7cf6b');
}

/** A power-up: a colored pill with its sign. */
export function drawPower(ctx: Ctx, w: number, h: number, power: BrickPower) {
  wash(ctx, w, h, h / 2, POWER_COLORS[power]);
  const x = w / 2;
  const y = h / 2;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (power === 'wide') {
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
  } else if (power === 'multi') {
    for (const dx of [-6, 0, 6]) {
      ctx.moveTo(x + dx + 2.2, y);
      ctx.arc(x + dx, y, 2.2, 0, Math.PI * 2);
    }
    ctx.fill();
  } else if (power === 'slow') {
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
