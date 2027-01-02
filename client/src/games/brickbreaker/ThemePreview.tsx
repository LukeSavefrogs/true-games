import { BB_BALL_R, BB_BRICK_H, BB_BRICK_W, BB_CELL_H, BB_CELL_W, BB_PADDLE_H, BB_STEEL, BB_W } from '@veroplay/shared';
import { useCallback } from 'react';
import { Drawing } from './Drawing';
import { type BrickTheme, LOOKS } from './look';

const ROWS = [
  [3, 3, 3, 3, 3, 3, 3, 3, 3],
  [2, 2, BB_STEEL, 2, 2, 2, BB_STEEL, 2, 2],
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
];
const H = 150;
const PADDLE_W = 92;

/** A slice of the field in a theme: the bricks, a drop, the ball and the paddle. */
export function ThemePreview({ theme }: { theme: BrickTheme }) {
  const paint = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      const look = LOOKS[theme];
      const at = (x: number, y: number, draw: () => void) => {
        ctx.save();
        ctx.translate(x, y);
        draw();
        ctx.restore();
      };
      look.field?.(ctx, w, h);
      ROWS.forEach((row, r) =>
        row.forEach((left, c) =>
          at(c * BB_CELL_W + 1.5, 12 + r * BB_CELL_H, () => look.brick(ctx, BB_BRICK_W, BB_BRICK_H, left)),
        ),
      );
      at(82, 88, () => look.drop(ctx, 30, 16, 'life'));
      at(214, 92, () => look.ball(ctx, BB_BALL_R * 2));
      at((w - PADDLE_W) / 2, h - 30, () => look.paddle(ctx, PADDLE_W, BB_PADDLE_H));
    },
    [theme],
  );
  return <Drawing w={BB_W} h={H} paint={paint} className="bb-preview" fluid />;
}
