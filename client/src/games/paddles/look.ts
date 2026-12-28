import type { PaddlesPower } from '@veroplay/shared';
import { DROP_COLORS, drawSign, wash } from '../brickbreaker/look';

/* How the pieces look, in the same watercolor as Brick Breaker's. */

type Ctx = CanvasRenderingContext2D;

/** Each seat's paddle. */
export const PADDLE_COLORS = ['#a688e0', '#5fbfb0'] as const;

export const POWER_COLORS: Record<PaddlesPower, string> = {
  wide: DROP_COLORS.wide,
  narrow: '#ec8f8f',
  fast: DROP_COLORS.fire,
  multi: DROP_COLORS.multi,
};

export const drawPaddle = (ctx: Ctx, w: number, h: number, seat: number) => wash(ctx, w, h, h / 2, PADDLE_COLORS[seat]);

export const drawBall = (ctx: Ctx, size: number, fast = false) =>
  wash(ctx, size, size, size / 2, fast ? '#ee7a3c' : '#f7cf6b');

export const drawBlock = (ctx: Ctx, w: number, h: number) => wash(ctx, w, h, 5, '#9aa0ae');

/** A round power-up, with its sign. */
export function drawPower(ctx: Ctx, size: number, kind: PaddlesPower) {
  wash(ctx, size, size, size / 2, POWER_COLORS[kind]);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 24, size / 24);
  drawSign(ctx, 0, 0, kind);
  ctx.restore();
}
