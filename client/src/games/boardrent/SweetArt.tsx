import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import type { GameIcon } from './themeIcon';

/*
 * Drawings in colour of the sweets theme: the corners, the coin and the
 * gingerbread castle in the middle of the board.
 */

const CHOCOLATE = '#3e2723';
const BISCUIT = '#c98a55';
const ICING = '#fffaf2';
const STRAWBERRY = '#e88ca5';
const MINT = '#9ed2c6';
const CARAMEL = '#d99b43';

function Drawing({ size = 24, children, ...props }: ComponentProps<GameIcon> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      stroke={CHOCOLATE}
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

/** The start: an arch of candy canes with a ribbon. */
export const CandyArch: GameIcon = (props) => (
  <Drawing {...props}>
    <path d="M5 22V11a7 7 0 0 1 14 0v11" fill="none" strokeWidth="5" />
    <path d="M5 22V11a7 7 0 0 1 14 0v11" fill="none" stroke={ICING} strokeWidth="3.4" />
    <path
      d="M5 22V11a7 7 0 0 1 14 0v11"
      fill="none"
      stroke={STRAWBERRY}
      strokeWidth="3.4"
      strokeLinecap="butt"
      strokeDasharray="2 2.2"
    />
    <path d="M12 4.5 7.5 2v5zM12 4.5 16.5 2v5z" fill={MINT} />
    <circle cx="12" cy="4.5" r="1.3" fill={CARAMEL} />
  </Drawing>
);

/** The free stop: a cup of hot chocolate. */
export const CocoaCup: GameIcon = (props) => (
  <Drawing {...props}>
    <ellipse cx="11" cy="20.5" rx="9" ry="1.8" fill={MINT} />
    <path d="M17 11h1.5a2.7 2.7 0 0 1 0 5.5H16" fill="none" strokeWidth="1.5" />
    <path d="M4 9.5h14c0 6-2 10-7 10s-7-4-7-10z" fill={STRAWBERRY} />
    <ellipse cx="11" cy="9.5" rx="7" ry="2.2" fill="#7b4a35" />
    <path d="M8 9.2c0-2 1.5-2 2-3 1 .8 3.5 1 3.5 3z" fill={ICING} />
    <path d="M7 4.5q-1-1 0-2M15 4.5q1-1 0-2" fill="none" />
  </Drawing>
);

/** The prison: a closed glass case, with a cake inside. */
export const GlassCase: GameIcon = (props) => (
  <Drawing {...props}>
    <path d="M3 20V9a9 7 0 0 1 18 0v11z" fill="#d6eff5" />
    <path d="M7.5 19v-5h9v5z" fill={BISCUIT} />
    <path
      d="M7 14.5a2 2 0 0 1 1.5-3h7a2 2 0 0 1 1.5 3q-1.2 1.5-2.5 0-1.2 1.5-2.5 0-1.2 1.5-2.5 0-1.2 1.5-2.5 0z"
      fill={STRAWBERRY}
    />
    <circle cx="12" cy="10.3" r="1.2" fill="#c24d5c" />
    <path d="M7.5 3.5V20M16.5 3.5V20" fill="none" stroke="#fff" strokeWidth="1.2" opacity=".8" />
    <path d="M2 20h20v2H2z" fill={CARAMEL} />
    <circle cx="12" cy="1.5" r="1" fill={CARAMEL} />
  </Drawing>
);

/** The money: chocolate in gold foil, with a milled edge. */
export const ChocolateCoin: GameIcon = (props) => (
  <Drawing {...props}>
    <circle cx="12" cy="12" r="10" fill={CARAMEL} stroke="#a86f22" strokeWidth="2.6" strokeDasharray="1.6 1" />
    <circle cx="12" cy="12" r="7.5" fill="#f0c36d" stroke="#a86f22" />
    <path
      d="M12 7c.3 2.7 3.6 3.8 3.6 6.5 0 2-1.6 3.2-3.6 3.2s-3.6-1.2-3.6-3.2C8.4 10.8 11.7 9.7 12 7z"
      fill="#6b3f2a"
      stroke="none"
    />
    <path d="M5.8 9.5a7 7 0 0 1 3.7-3.7" fill="none" stroke="#fff5d8" strokeWidth="1.4" />
  </Drawing>
);

/** Icing running down from the top of a wall, `n` drops wide. */
function Icing({ x, y, width, n, fill = ICING }: { x: number; y: number; width: number; n: number; fill?: string }) {
  const w = width / n;
  const drops = Array.from(
    { length: n },
    (_, i) => `v${i % 2 ? 1 : 2.4}a${w / 2} ${w / 2} 0 0 1-${w} 0v-${i % 2 ? 1 : 2.4}`,
  );
  return <path d={`M${x} ${y}h${width}${drops.join('')}z`} fill={fill} />;
}

function Cloud({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={fill} opacity=".7">
      <circle cx="-6" cy="1" r="4" />
      <circle cx="0" cy="-1.5" r="5.5" />
      <circle cx="6" cy="1" r="4.2" />
      <rect x="-9" y="1" width="18" height="4.2" rx="2.1" />
    </g>
  );
}

function Tower({ x, dome }: { x: number; dome: string }) {
  return (
    <g>
      <rect x={x - 6} y="50" width="12" height="36" fill="#b97a47" />
      <path d={`M${x - 8} 50c0-8 6-9 8-15 2 6 8 7 8 15z`} fill={dome} />
      <circle cx={x} cy="34.5" r="1.6" fill={CARAMEL} />
      <Icing x={x - 7} y={50} width={14} n={5} />
      <path d={`M${x - 2.2} 68v-5a2.2 2.2 0 0 1 4.4 0v5z`} fill="#ffe3a6" stroke={ICING} />
    </g>
  );
}

const SPRINKLES = [STRAWBERRY, MINT, CARAMEL, '#b9a3dc', STRAWBERRY, MINT, CARAMEL, '#a9cfe8'];

/** Behind the decks and the dice: the castle, and some slow sprinkles. */
export function CakeCastle() {
  return (
    <div className="br-scene" aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice">
        <Cloud x={13} y={42} fill="#f8cbd7" />
        <Cloud x={88} y={38} fill="#cfe9e2" />
        <Cloud x={10} y={70} fill="#cfe9e2" />
        <Cloud x={91} y={66} fill="#f8cbd7" />
        <ellipse cx="50" cy="87" rx="44" ry="7" fill={MINT} opacity=".6" />
        <Tower x={26} dome={STRAWBERRY} />
        <Tower x={74} dome={STRAWBERRY} />
        <rect x="42" y="30" width="16" height="16" fill={BISCUIT} />
        <path d="M40 30c0-10 8-11 10-18 2 7 10 8 10 18z" fill={MINT} />
        <path d="M50 12V7l5 1.7-5 1.8" fill={STRAWBERRY} stroke={CARAMEL} strokeWidth=".8" />
        <Icing x={41} y={30} width={18} n={7} />
        <rect x="36" y="45" width="28" height="17" fill={BISCUIT} />
        <Icing x={35} y={45} width={30} n={9} fill="#f8cbd7" />
        <rect x="30" y="61" width="40" height="26" fill={BISCUIT} />
        <Icing x={29} y={61} width={42} n={13} />
        <path d="M44.5 87V77a5.5 5.5 0 0 1 11 0v10z" fill="#6b3f2a" stroke={ICING} strokeWidth="1.2" />
        <circle cx="53" cy="80" r=".9" fill={CARAMEL} />
        {[36, 64].map((x) => (
          <g key={x}>
            <circle cx={x} cy="74" r="3.2" fill="#ffe3a6" stroke={ICING} strokeWidth="1.2" />
            <path d={`M${x} 70.8v6.4M${x - 3.2} 74h6.4`} stroke={ICING} strokeWidth=".8" />
          </g>
        ))}
        {[42, 50, 58].map((x, i) => (
          <circle key={x} cx={x} cy="55" r="1.9" fill={[STRAWBERRY, CARAMEL, MINT][i]} />
        ))}
        <circle cx="50" cy="39" r="2.5" fill="#ffe3a6" stroke={ICING} />
        {[18, 82].map((x) => (
          <g key={x}>
            <circle cx={x} cy="86" r="4" fill="#d9a066" />
            <path
              d={`M${x - 1.5} 84.5h.1M${x + 1.6} 85.5h.1M${x - 0.3} 88h.1`}
              stroke="#6b3f2a"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>
        ))}
      </svg>
      {SPRINKLES.map((color, i) => (
        <span
          key={i}
          className="br-sprinkle"
          style={
            {
              left: `${6 + i * 12.5}%`,
              background: color,
              '--tilt': `${i * 47}deg`,
              animationDuration: `${18 + (i % 4) * 3}s`,
              animationDelay: `${i * -5.3}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
