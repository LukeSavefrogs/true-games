import type { SnakeState } from '@veroplay/shared';
import type { CSSProperties, SVGProps } from 'react';

/*
 * Snake's shield potion: the bottle on the grid, the halo around the snake
 * while the shield is on and the badge with the seconds left.
 */

/** Time left when the halo starts to flash. */
const ENDING_MS = 2000;

/** A round bottle with a cork, full of turquoise potion. */
export function Potion(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" {...props}>
      <g transform="rotate(12 16 16)" strokeLinejoin="round" strokeLinecap="round">
        <path d="M13 8 V13 A9 9 0 1 0 19 13 V8 Z" fill="#e3fbfb" fillOpacity="0.9" stroke="#2a7f8f" strokeWidth="1.5" />
        <path d="M8.6 20 Q12 18.4 16 20 T23.4 20 A7.5 7.5 0 1 1 8.6 20 Z" fill="#23cfc6" />
        <path d="M9.6 25 A7.5 7.5 0 0 0 22.4 25 Q16 28 9.6 25 Z" fill="#129c9f" />
        <rect x="12.6" y="2.6" width="6.8" height="5" rx="1.4" fill="#c98d5a" stroke="#80512a" strokeWidth="1.2" />
        <rect x="11.6" y="7.4" width="8.8" height="2.4" rx="1.2" fill="#c8f1f2" stroke="#2a7f8f" strokeWidth="1.2" />
        <circle cx="13.5" cy="23" r="1.2" fill="#c9fffa" />
        <circle cx="18" cy="24.6" r="0.9" fill="#c9fffa" />
        <path d="M10.4 18.4 Q11 16.4 12.6 15.4" fill="none" stroke="#fff" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

/** Layers of the halo, from the bottom: a soft glow, the bright edge and a pale gap around the snake. */
const LAYERS = [
  { name: 'glow', size: 1.46, rx: 0.3 },
  { name: 'edge', size: 1.26, rx: 0.2 },
  { name: 'gap', size: 1.12, rx: 0.14 },
];

/**
 * A tube around the whole snake, well apart from its skin. Each layer is a
 * square per segment: they overlap, so together they look like one shape.
 */
export function ShieldHalo({ length, place, ms }: { length: number; place: (i: number) => CSSProperties; ms: number }) {
  return (
    <g className={ms <= ENDING_MS ? 'snake-shield ending' : 'snake-shield'}>
      {LAYERS.map(({ name, size, rx }) => (
        <g key={name} className={`snake-shield-${name}`}>
          {Array.from({ length }, (_, i) => (
            <g key={i} style={place(i)}>
              <rect x={(1 - size) / 2} y={(1 - size) / 2} width={size} height={size} rx={rx} />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

const BADGE = { width: 1.9, height: 0.96 };

/** Where the badge goes: next to the head, never in front of it. */
function badgeAt({ body: [head], dir, cols }: SnakeState) {
  if (dir === 'up' || dir === 'down') {
    const right = head.x + 1.4;
    return { x: right + BADGE.width <= cols ? right : head.x - 0.4 - BADGE.width, y: head.y + 0.02 };
  }
  const x = Math.min(Math.max(head.x + 0.5 - BADGE.width / 2, 0), cols - BADGE.width);
  return { x, y: head.y >= 2 ? head.y - 0.4 - BADGE.height : head.y + 1.4 };
}

/** A shield and the seconds left, following the head. */
export function ShieldBadge({ state, transition }: { state: SnakeState; transition: string }) {
  const { x, y } = badgeAt(state);
  return (
    <g style={{ transition, transform: `translate(${x}px, ${y}px)` }} className="snake-shield-badge">
      {/* Drawn at 20 units per cell: browsers don't like font sizes under 1px. */}
      <g transform="scale(0.05)">
        <rect width={BADGE.width * 20} height={BADGE.height * 20} rx={BADGE.height * 10} />
        <path d="M11 3.6 L16.4 5.4 V9.4 Q16.4 13.6 11 15.8 Q5.6 13.6 5.6 9.4 V5.4 Z" />
        <text x="19" y="14">{`${Math.ceil(state.shieldMs / 1000)}s`}</text>
      </g>
    </g>
  );
}
