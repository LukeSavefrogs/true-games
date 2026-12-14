import { useId } from 'react';

/**
 * Top view of a warship, bow on the left (or on top when vertical), painted in
 * watercolor and ink: one drawing for each ship of the fleet, by its position in
 * BATTLESHIP_FLEET. Units: 100 per cell along the ship, 100 across.
 */
type Kind = 'carrier' | 'battleship' | 'cruiser' | 'submarine' | 'destroyer';
const KINDS: Kind[] = ['carrier', 'battleship', 'cruiser', 'submarine', 'destroyer'];

/** Hull with a pointed bow and a rounded stern, `w` = half width. */
function hull(L: number, w: number, bow: number) {
  const top = 50 - w;
  const bottom = 50 + w;
  return [
    `M 3 50`,
    `C ${bow * 0.35} ${top + w * 0.25}, ${bow * 0.7} ${top}, ${bow} ${top}`,
    `L ${L - 16} ${top}`,
    `Q ${L - 4} ${top} ${L - 4} ${top + 12}`,
    `L ${L - 4} ${bottom - 12}`,
    `Q ${L - 4} ${bottom} ${L - 16} ${bottom}`,
    `L ${bow} ${bottom}`,
    `C ${bow * 0.7} ${bottom}, ${bow * 0.35} ${bottom - w * 0.25}, 3 50 Z`,
  ].join(' ');
}

const submarineHull = (L: number) =>
  `M 8 50 C 8 28, 40 24, 70 24 L ${L - 60} 24 C ${L - 30} 24, ${L - 20} 40, ${L - 10} 50 C ${L - 20} 60, ${L - 30} 76, ${L - 60} 76 L 70 76 C 40 76, 8 72, 8 50 Z`;

/** Half width of each hull. */
const WIDTH: Record<Kind, number> = { carrier: 42, battleship: 38, cruiser: 33, submarine: 26, destroyer: 29 };

/** Gun turret with its barrels, pointing to the bow (-1) or the stern (1). */
function Turret({ x, r = 12, dir = -1 }: { x: number; r?: number; dir?: -1 | 1 }) {
  const len = r * 2.1;
  const x0 = dir < 0 ? x - len : x;
  return (
    <g>
      <rect className="bs-ink-fill" x={x0} y={50 - r * 0.45} width={len} height={r * 0.28} rx={2} />
      <rect className="bs-ink-fill" x={x0} y={50 + r * 0.17} width={len} height={r * 0.28} rx={2} />
      <circle className="bs-turret" cx={x} cy={50} r={r} />
      <circle className="bs-ink-fill" cx={x} cy={50} r={r * 0.25} opacity={0.6} />
    </g>
  );
}

/** Round funnel with its dark mouth and a coral band. */
function Funnel({ x, r }: { x: number; r: number }) {
  return (
    <g>
      <circle className="bs-accent" cx={x} cy={50} r={r} />
      <circle className="bs-ink-fill" cx={x} cy={50} r={r * 0.6} />
    </g>
  );
}

/** Bridge: a cream block with a row of windows. */
function Bridge({ x, w, h }: { x: number; w: number; h: number }) {
  const windows = Math.max(2, Math.round(w / 18));
  return (
    <g>
      <rect className="bs-detail" x={x} y={50 - h / 2} width={w} height={h} rx={h * 0.25} />
      {Array.from({ length: windows }, (_, i) => (
        <rect
          key={i}
          className="bs-ink-fill"
          x={x + ((i + 0.5) * w) / windows - 3}
          y={50 - h * 0.18}
          width={6}
          height={h * 0.36}
          rx={2}
          opacity={0.7}
        />
      ))}
    </g>
  );
}

/** Lines along the deck, as planks drawn in pencil. */
function Planks({ from, to, w }: { from: number; to: number; w: number }) {
  return (
    <g className="bs-pencil">
      <line x1={from} y1={50 - w} x2={to} y2={50 - w} />
      <line x1={from} y1={50 + w} x2={to} y2={50 + w} />
    </g>
  );
}

function Details({ kind, L }: { kind: Kind; L: number }) {
  switch (kind) {
    case 'carrier':
      return (
        <>
          <path className="bs-deck" d={`M 60 14 L ${L - 14} 14 L ${L - 14} 86 L 60 86 Q 34 50 60 14 Z`} />
          <line className="bs-runway" x1={70} y1={50} x2={L - 24} y2={50} />
          <line className="bs-runway" x1={90} y1={72} x2={L * 0.55} y2={30} />
          <rect className="bs-detail" x={L * 0.6} y={16} width={80} height={18} rx={5} />
          <circle className="bs-accent" cx={L * 0.6 + 64} cy={25} r={5} />
          <rect className="bs-lift" x={L * 0.3} y={56} width={34} height={22} rx={3} />
          <rect className="bs-lift" x={L * 0.8} y={30} width={34} height={22} rx={3} />
        </>
      );
    case 'battleship':
      return (
        <>
          <path className="bs-deck" d={hull(L, 27, L * 0.2)} transform={`translate(${L * 0.04} 0) scale(0.94 1)`} />
          <Planks from={L * 0.12} to={L * 0.92} w={13} />
          <Turret x={L * 0.17} r={14} />
          <Turret x={L * 0.29} r={13} />
          <Bridge x={L * 0.38} w={L * 0.15} h={36} />
          <Funnel x={L * 0.58} r={10} />
          <Funnel x={L * 0.66} r={9} />
          <Turret x={L * 0.82} r={14} dir={1} />
        </>
      );
    case 'cruiser':
      return (
        <>
          <path className="bs-deck" d={hull(L, 23, L * 0.22)} transform={`translate(${L * 0.05} 0) scale(0.93 1)`} />
          <Planks from={L * 0.15} to={L * 0.92} w={11} />
          <Turret x={L * 0.25} r={12} />
          <Bridge x={L * 0.37} w={L * 0.2} h={30} />
          <Funnel x={L * 0.64} r={9} />
          <Turret x={L * 0.83} r={12} dir={1} />
        </>
      );
    case 'submarine':
      return (
        <>
          <ellipse className="bs-deck" cx={L * 0.46} cy={50} rx={L * 0.34} ry={10} />
          <rect className="bs-detail" x={L * 0.33} y={37} width={L * 0.17} height={26} rx={13} />
          <circle className="bs-ink-fill" cx={L * 0.37} cy={50} r={4} opacity={0.7} />
          <circle className="bs-accent" cx={L * 0.46} cy={50} r={5} />
          <path className="bs-ink-fill" d={`M ${L - 30} 50 L ${L - 6} 28 L ${L - 6} 72 Z`} opacity={0.75} />
        </>
      );
    case 'destroyer':
      return (
        <>
          <path className="bs-deck" d={hull(L, 19, L * 0.26)} transform={`translate(${L * 0.06} 0) scale(0.92 1)`} />
          <Turret x={L * 0.27} r={11} />
          <Bridge x={L * 0.39} w={L * 0.24} h={28} />
          <Funnel x={L * 0.7} r={8} />
          <Turret x={L * 0.86} r={9} dir={1} />
        </>
      );
  }
}

/** Soft, slightly wobbly edges and a light grain, as paint on paper. */
export function WatercolorFilter({ id, seed = 1, scale = 4 }: { id: string; seed?: number; scale?: number }) {
  return (
    <filter id={id} x="-8%" y="-20%" width="116%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={seed} result="wobble" />
      <feDisplacementMap in="SourceGraphic" in2="wobble" scale={scale} xChannelSelector="R" yChannelSelector="G" result="paint" />
      <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves={2} seed={seed + 7} result="grain" />
      <feColorMatrix in="grain" values="0 0 0 0 0.25  0 0 0 0 0.22  0 0 0 0 0.3  0 0 0 0.45 -0.12" result="dots" />
      <feComposite in="dots" in2="paint" operator="in" result="granulation" />
      <feMerge>
        <feMergeNode in="paint" />
        <feMergeNode in="granulation" />
      </feMerge>
    </filter>
  );
}

/** An id usable in `url(#…)`: React's ids may hold characters that need escaping. */
export const useSvgId = () => `bs${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

export function ShipShape({ index, size, vertical = false }: { index: number; size: number; vertical?: boolean }) {
  const filter = useSvgId();
  const kind = KINDS[index] ?? 'destroyer';
  const L = size * 100;
  const outline = kind === 'submarine' ? submarineHull(L) : hull(L, WIDTH[kind], kind === 'carrier' ? L * 0.12 : L * 0.24);
  return (
    <svg
      className="bs-ship-svg"
      viewBox={vertical ? `0 0 100 ${L}` : `0 0 ${L} 100`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <WatercolorFilter id={filter} seed={index + 1} />
      </defs>
      {/* Rotated a quarter turn: x along the ship becomes y, the bow goes on top. */}
      <g transform={vertical ? 'translate(100 0) rotate(90)' : undefined}>
        <g filter={`url(#${filter})`}>
          {/* The coral rim shows around the hull, as a boot topping. */}
          <path className="bs-rim" d={outline} />
          <path className="bs-hull" d={outline} transform={`translate(0 50) scale(1 0.88) translate(0 -50)`} />
          <Details kind={kind} L={L} />
        </g>
        {/* Ink drawn over the paint, not quite on its edges. */}
        <path className="bs-ink" d={outline} />
      </g>
    </svg>
  );
}
