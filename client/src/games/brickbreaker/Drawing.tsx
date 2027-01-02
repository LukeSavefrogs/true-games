import { useEffect, useRef } from 'react';

interface Props {
  /** In units of the field. */
  w: number;
  h: number;
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  className: string;
  /** As wide as its place on the page, instead of `w` pixels. */
  fluid?: boolean;
}

/** A picture drawn as in the game. */
export function Drawing({ w, h, paint, className, fluid = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const ratio = Math.ceil(window.devicePixelRatio || 1) * (fluid ? 2 : 1);
    // It clears the canvas too.
    el.width = w * ratio;
    el.height = h * ratio;
    const ctx = el.getContext('2d')!;
    ctx.scale(ratio, ratio);
    paint(ctx, w, h);
  }, [w, h, paint, fluid]);
  return <canvas ref={canvas} className={className} style={fluid ? undefined : { width: w, height: h }} aria-hidden />;
}
