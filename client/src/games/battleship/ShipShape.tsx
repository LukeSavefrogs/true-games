/**
 * Top view of a warship, bow on the left (or on top when vertical): one
 * drawing for each ship of the fleet, by its position in BATTLESHIP_FLEET.
 * Units: 100 per cell along the ship, 100 across.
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

/** Gun turret with its barrels, pointing to the bow (-1) or the stern (1). */
function Turret({ x, r = 12, dir = -1 }: { x: number; r?: number; dir?: -1 | 1 }) {
  const len = r * 2.1;
  const x0 = dir < 0 ? x - len : x;
  return (
    <g>
      <rect className="bs-dark" x={x0} y={50 - r * 0.45} width={len} height={r * 0.3} rx={2} />
      <rect className="bs-dark" x={x0} y={50 + r * 0.15} width={len} height={r * 0.3} rx={2} />
      <circle className="bs-turret" cx={x} cy={50} r={r} />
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
          <line className="bs-runway" x1={90} y1={70} x2={L * 0.55} y2={32} />
          <rect className="bs-dark" x={L * 0.62} y={8} width={70} height={18} rx={4} />
          <rect className="bs-detail" x={L * 0.62 + 46} y={11} width={14} height={12} rx={2} />
          <rect className="bs-dark" x={L * 0.3} y={54} width={34} height={20} rx={4} opacity={0.6} />
          <rect className="bs-dark" x={L * 0.78} y={30} width={34} height={20} rx={4} opacity={0.6} />
        </>
      );
    case 'battleship':
      return (
        <>
          <path className="bs-deck" d={hull(L, 26, L * 0.2)} transform={`translate(${L * 0.04} 0) scale(0.94 1)`} />
          <Turret x={L * 0.2} r={14} />
          <Turret x={L * 0.31} r={13} />
          <rect className="bs-detail" x={L * 0.4} y={33} width={L * 0.22} height={34} rx={8} />
          <circle className="bs-dark" cx={L * 0.56} cy={50} r={9} />
          <Turret x={L * 0.8} r={14} dir={1} />
        </>
      );
    case 'cruiser':
      return (
        <>
          <path className="bs-deck" d={hull(L, 22, L * 0.22)} transform={`translate(${L * 0.05} 0) scale(0.93 1)`} />
          <Turret x={L * 0.27} r={12} />
          <rect className="bs-detail" x={L * 0.4} y={35} width={L * 0.25} height={30} rx={7} />
          <circle className="bs-dark" cx={L * 0.6} cy={50} r={8} />
          <Turret x={L * 0.82} r={12} dir={1} />
        </>
      );
    case 'submarine':
      return (
        <>
          <ellipse className="bs-deck" cx={L * 0.46} cy={50} rx={L * 0.34} ry={9} />
          <rect className="bs-dark" x={L * 0.34} y={38} width={L * 0.16} height={24} rx={12} />
          <path className="bs-dark" d={`M ${L - 30} 50 L ${L - 6} 26 L ${L - 6} 74 Z`} />
        </>
      );
    case 'destroyer':
      return (
        <>
          <path className="bs-deck" d={hull(L, 18, L * 0.26)} transform={`translate(${L * 0.06} 0) scale(0.92 1)`} />
          <Turret x={L * 0.28} r={11} />
          <rect className="bs-detail" x={L * 0.42} y={36} width={L * 0.26} height={28} rx={7} />
          <circle className="bs-dark" cx={L * 0.62} cy={50} r={7} />
          <Turret x={L * 0.84} r={9} dir={1} />
        </>
      );
  }
}

export function ShipShape({ index, size, vertical = false }: { index: number; size: number; vertical?: boolean }) {
  const kind = KINDS[index] ?? 'destroyer';
  const L = size * 100;
  const body =
    kind === 'submarine' ? (
      <path
        className="bs-hull"
        d={`M 8 50 C 8 28, 40 24, 70 24 L ${L - 60} 24 C ${L - 30} 24, ${L - 20} 40, ${L - 10} 50 C ${L - 20} 60, ${L - 30} 76, ${L - 60} 76 L 70 76 C 40 76, 8 72, 8 50 Z`}
      />
    ) : (
      <path className="bs-hull" d={hull(L, kind === 'carrier' ? 42 : kind === 'battleship' ? 38 : kind === 'cruiser' ? 33 : 29, kind === 'carrier' ? L * 0.12 : L * 0.24)} />
    );
  return (
    <svg
      className="bs-ship-svg"
      viewBox={vertical ? `0 0 100 ${L}` : `0 0 ${L} 100`}
      preserveAspectRatio="none"
      aria-hidden
    >
      {/* Rotated a quarter turn: x along the ship becomes y, the bow goes on top. */}
      <g transform={vertical ? 'translate(100 0) rotate(90)' : undefined}>
        {body}
        <Details kind={kind} L={L} />
      </g>
    </svg>
  );
}
