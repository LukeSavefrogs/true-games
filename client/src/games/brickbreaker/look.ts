import { BB_STEEL, type BrickDrop, bbIsMalus } from '@veroplay/shared';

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

export const DROP_COLORS: Record<BrickDrop, string> = {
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

type Ctx = CanvasRenderingContext2D;

/** A rounded box washed with a color: lighter at its top left, darker at the rim. */
export function wash(ctx: Ctx, w: number, h: number, r: number, color: string) {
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

/** A ball on fire: a hot rim around a bright heart. */
export function drawFireBall(ctx: Ctx, size: number) {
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
export function drawDrop(ctx: Ctx, w: number, h: number, drop: BrickDrop) {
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
