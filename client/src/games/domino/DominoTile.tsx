import type { DominoTile } from '@veroplay/shared';

/** Pips of a half, in a square from 0 to 1 (a vertical tile: the 6 stands in two columns). */
const PIPS: Record<number, [number, number][]> = {
  0: [],
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.27, 0.27],
    [0.5, 0.5],
    [0.73, 0.73],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  6: [
    [0.27, 0.24],
    [0.73, 0.24],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.76],
    [0.73, 0.76],
  ],
};

interface ShapeProps {
  x: number;
  y: number;
  values: readonly [number, number];
  vertical: boolean;
  className?: string;
}

/** A tile drawn in SVG units: 1 per half (2×1 or 1×2), with its top left corner at x, y. */
export function TileShape({ x, y, values, vertical, className = '' }: ShapeProps) {
  const [w, h] = vertical ? [1, 2] : [2, 1];
  const gap = 0.04;
  return (
    <g className={`dm-tile ${className}`} transform={`translate(${x} ${y})`}>
      <rect className="dm-face" x={gap} y={gap} width={w - gap * 2} height={h - gap * 2} rx={0.14} />
      <line
        className="dm-split"
        x1={vertical ? 0.18 : 1}
        y1={vertical ? 1 : 0.18}
        x2={vertical ? 0.82 : 1}
        y2={vertical ? 1 : 0.82}
      />
      {values.map((v, half) =>
        PIPS[v].map(([px, py], i) => {
          // Horizontal tiles turn the pattern, so the 6 lies in two rows.
          const [cx, cy] = vertical ? [px, py + half] : [py + half, px];
          return <circle key={`${half}-${i}`} className="dm-pip" cx={cx} cy={cy} r={0.085} />;
        }),
      )}
    </g>
  );
}

/** A tile on its own (in the hand, in the rules), standing up unless `horizontal`. */
export function TileSvg({
  tile,
  horizontal = false,
  className = '',
}: {
  tile: DominoTile;
  horizontal?: boolean;
  className?: string;
}) {
  const [w, h] = horizontal ? [2, 1] : [1, 2];
  return (
    <svg className={`dm-svg ${className}`} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <TileShape x={0} y={0} values={tile} vertical={!horizontal} />
    </svg>
  );
}

/** Back of a tile (the other players' hands, the stock). */
export function TileBack({ horizontal = false }: { horizontal?: boolean }) {
  const [w, h] = horizontal ? [2, 1] : [1, 2];
  return (
    <svg className="dm-svg dm-back" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <rect className="dm-face" x={0.04} y={0.04} width={w - 0.08} height={h - 0.08} rx={0.14} />
    </svg>
  );
}

export const tileName = (t: DominoTile) => `${t[0]}-${t[1]}`;
