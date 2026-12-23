import {
  DRAWPASS_COLORS,
  DRAWPASS_ERASER,
  DRAWPASS_ERASER_WIDTHS,
  DRAWPASS_SIZE,
  DRAWPASS_WIDTHS,
} from '@veroplay/shared';
import type { DrawPassStroke } from '@veroplay/shared';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type DOMAttributes } from 'react';
import { Canvas, type CanvasPath } from 'react-sketch-canvas';

/** Width of a stroke on the paper, in its own units. */
export const strokeWidth = (c: number, w: number) =>
  (c === DRAWPASS_ERASER ? DRAWPASS_ERASER_WIDTHS : DRAWPASS_WIDTHS)[w];

/** A saved stroke, as the canvas library draws it. */
export function toPath({ c, w, p }: DrawPassStroke): CanvasPath {
  const paths = [];
  for (let i = 0; i < p.length; i += 2) paths.push({ x: p[i], y: p[i + 1] });
  return { paths, strokeColor: DRAWPASS_COLORS[c], strokeWidth: strokeWidth(c, w), drawMode: true };
}

/** A stroke of the canvas library, with the indices of its color and width. */
export function fromPath({ paths, strokeColor, strokeWidth: width }: CanvasPath) {
  const c = Math.max(0, (DRAWPASS_COLORS as readonly string[]).indexOf(strokeColor));
  const widths: readonly number[] = c === DRAWPASS_ERASER ? DRAWPASS_ERASER_WIDTHS : DRAWPASS_WIDTHS;
  return { c, w: Math.max(0, widths.indexOf(width)), points: paths };
}

/**
 * A square sheet as wide as its container. Its content is always
 * DRAWPASS_SIZE pixels wide and scaled with CSS, so drawings have the same
 * coordinates on every screen (also when a phone is turned).
 */
export function Paper({
  children,
  label,
  ...pointer
}: { children: ReactNode; label: string } & Pick<
  DOMAttributes<HTMLDivElement>,
  'onPointerDown' | 'onPointerUp' | 'onPointerCancel'
>) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setScale(el.clientWidth / DRAWPASS_SIZE);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="dp-paper" ref={ref} role="img" aria-label={label} {...pointer}>
      <div className="dp-sheet" style={{ width: DRAWPASS_SIZE, height: DRAWPASS_SIZE, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

const nothing = () => {};

/** A finished drawing. */
export function Drawing({ strokes, label }: { strokes: DrawPassStroke[]; label: string }) {
  const paths = useMemo(() => strokes.map(toPath), [strokes]);
  return (
    <Paper label={label}>
      <Canvas
        paths={paths}
        readOnly
        isDrawing={false}
        onPointerDown={nothing}
        onPointerMove={nothing}
        onPointerUp={nothing}
        allowOnlyPointerType="all"
        backgroundImage=""
        canvasColor={DRAWPASS_COLORS[DRAWPASS_ERASER]}
        exportWithBackgroundImage={false}
        width="100%"
        height="100%"
        style={{}}
        svgStyle={{}}
        touchAction="auto"
      />
    </Paper>
  );
}
