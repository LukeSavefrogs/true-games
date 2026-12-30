import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import type { GameIcon } from './themeIcon';

/*
 * Drawings in colour of the sweets theme: the corners, the money, the stamp of
 * the contracts and the gingerbread castle in the middle of the board.
 */

const CHOCOLATE = '#3e2723';
const COCOA = '#6b3f2a';
const BISCUIT = '#cf955f';
const CRUST = '#a86a3d';
const ICING = '#fffaf2';
const STRAWBERRY = '#e88ca5';
const BERRY = '#c4607d';
const MINT = '#9ed2c6';
const CARAMEL = '#d99b43';
const HONEY = '#ffe3a6';

type DrawingProps = ComponentProps<GameIcon>;

function Drawing({ size = 24, children, ...props }: DrawingProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      fill="none"
      stroke={CHOCOLATE}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

const ARCH = 'M10 43V22a14 14 0 0 1 28 0v21';

/** The start: an arch of candy canes with a ribbon, and the light of the oven behind it. */
export const CandyArch: GameIcon = (props) => (
  <Drawing {...props}>
    <path d="M13 43V22a11 11 0 0 1 22 0v21z" fill={HONEY} stroke="none" />
    <path d="M18 43V26a6 6 0 0 1 12 0v17z" fill="#ffc56b" stroke="none" opacity=".7" />
    <path d={ARCH} strokeWidth="9" />
    <path d={ARCH} stroke={ICING} strokeWidth="6.4" />
    <path d={ARCH} stroke={STRAWBERRY} strokeWidth="6.4" strokeLinecap="butt" strokeDasharray="3.6 4.2" />
    <path d="M8.4 41V22A15.6 15.6 0 0 1 19 7.2" stroke="#fff" strokeWidth="1.2" opacity=".8" />
    <path d="M3 46q0-5 5-5h4q5 0 5 5zM31 46q0-5 5-5h4q5 0 5 5z" fill={ICING} />
    <path d="M24 9 13.5 3q-2 6 0 12zM24 9l10.5-6q2 6 0 12z" fill={MINT} />
    <path d="m22 11-4 8 4-1 2 3 1-9M26 11l4 8-4-1-2 3" fill={MINT} />
    <path d="M16 7l4 2M32 7l-4 2" stroke="#6fae9f" />
    <circle cx="24" cy="9.5" r="3.2" fill={CARAMEL} />
  </Drawing>
);

/** The free stop: a cup of hot chocolate with whipped cream, and a biscuit on the saucer. */
export const CocoaCup: GameIcon = (props) => (
  <Drawing {...props}>
    <path d="M15 9q-3-3 0-6M23 7q-3-3 0-6M31 9q-3-3 0-6" stroke={CARAMEL} strokeWidth="1.8" />
    <ellipse cx="22" cy="41.5" rx="20" ry="4.5" fill={MINT} />
    <ellipse cx="22" cy="40.5" rx="13" ry="2.2" fill="#7fbcae" stroke="none" />
    <path d="M35 22h3a5.5 5.5 0 0 1 0 11h-5" strokeWidth="5" />
    <path d="M35 22h3a5.5 5.5 0 0 1 0 11h-5" stroke={STRAWBERRY} strokeWidth="2.4" />
    <path d="M7 19h29c0 12-4 21-14.5 21S7 31 7 19z" fill={STRAWBERRY} />
    <path d="M11 25c.6 5 2.5 9 5.5 11" stroke="#fbd3dc" strokeWidth="2.2" />
    <path d="M24 34l-3.3-3.2a2.2 2.2 0 0 1 3.3-2.9 2.2 2.2 0 0 1 3.3 2.9z" fill={ICING} stroke="none" />
    <ellipse cx="21.5" cy="19" rx="14.5" ry="4" fill={COCOA} />
    <path d="M12 18.5c-1-3 2-5 4-4.5 0-3 4-4 5.5-6 1 2 5.5 3 5.5 6 2.5-.5 5 2 3.5 4.5-4 3-14 3-18.5 0z" fill={ICING} />
    <path d="M16 14q5 2.5 11 0M20 10.5q2 1 4 .5" stroke="#e5cdb4" strokeWidth="1.2" />
    <circle cx="39" cy="40" r="5" fill={BISCUIT} />
    <path d="M37.5 38.5h.01M40.5 39.5h.01M38.5 42h.01" stroke={COCOA} strokeWidth="1.8" />
  </Drawing>
);

/** The prison: a cake in the fridge, under a dome of frosted glass. */
export const GlassCase: GameIcon = (props) => (
  <Drawing {...props}>
    <path d="M6 40V21a18 15 0 0 1 36 0v19z" fill="#d6eff5" />
    <path d="M14 38V27h20v11z" fill={BISCUIT} />
    <path d="M14 32h20" stroke={ICING} strokeWidth="2.4" />
    <path
      d="M13 28a4 4 0 0 1 3-6h16a4 4 0 0 1 3 6q-2.2 3-4.4 0-2.2 4-4.4 0-2.2 3-4.4 0-2.2 4-4.4 0-2.2 3-4.4 0z"
      fill={STRAWBERRY}
    />
    <circle cx="24" cy="19.5" r="2.8" fill="#c24d5c" />
    <path d="M23.2 18.7h.01" stroke="#fff" strokeWidth="1.4" />
    <path
      d="M12 14v6M9.4 15.5l5.2 3M14.6 15.5l-5.2 3M35 11v5M32.8 12.2l4.4 2.6M37.2 12.2l-4.4 2.6"
      stroke="#6fb4d0"
      strokeWidth="1.3"
    />
    <path d="M10 37V22M38 37V24" stroke="#fff" strokeWidth="2.4" />
    <path d="M4 40h40v5H4z" fill={CARAMEL} />
    <path d="M8 42.5h32" stroke={HONEY} />
    <circle cx="24" cy="4" r="2.4" fill={CARAMEL} />
  </Drawing>
);

/** Go to prison: a cake forgotten in the oven, still smoking. */
export const BurntCake: GameIcon = (props) => (
  <Drawing {...props}>
    <path d="M16 14c-4-3 3-5 0-10M25 12c-4-3 3-6 0-10M34 14c-4-3 3-5 0-10" stroke="#8b7a74" strokeWidth="2.2" />
    <ellipse cx="24" cy="41.5" rx="20" ry="4" fill={ICING} />
    <path d="M9 24h30v14q-15 5-30 0z" fill="#6b4433" />
    <path d="M9 31q15 5 30 0" stroke={CARAMEL} strokeWidth="2.2" />
    <path
      d="M8 24c-1-5 4-7 7-6 3-3 6-1 9-2 4-1 6 0 9 2 4-1 8 2 7 6-1 5-4 4-5 1-1 7-5 7-6 1-1 4-4 4-5 0-1 8-6 7-6 0-1 4-4 4-5 0-1 3-4 3-5-2z"
      fill={CHOCOLATE}
    />
    <path d="M14 21q3-2 6-1.5" stroke="#8a6558" strokeWidth="1.8" />
    <path d="M38 41c-6 0-8-5-5-9 1 2 2 2 2 2 0-4 1-7 4-9 0 4 6 6 6 11 0 3-3 5-7 5z" fill="#e8763c" />
    <path d="M38.5 41c-3 0-4-3-2-5 1 1 1.5 1 1.5 1 0-2 1-3 2-4 .5 2 2.5 3 2.5 5s-2 3-4 3z" fill={HONEY} stroke="none" />
  </Drawing>
);

/** The money: a drop of dark chocolate, shiny, with an edge of caramel that shows on every colour. */
export const ChocolateDrop: GameIcon = (props) => (
  <Drawing {...props}>
    <path
      d="M24 3c2 9 14 18 14 28a14 14 0 0 1-28 0C10 21 22 12 24 3z"
      fill="#5a3022"
      stroke={CARAMEL}
      strokeWidth="3.6"
    />
    <path d="M34.5 26c3 9-3 16-10.5 16-4.5 0-8-2-10-5 9 2 18-2 20.5-11z" fill="#3a1d14" stroke="none" />
    <path d="M16.5 30c0-5 3-8.5 5.5-12.5" stroke="#f4cf9a" strokeWidth="4" />
  </Drawing>
);

/** The stamp of the shop on a contract: strawberry ink, with a scalloped edge and a cupcake. */
export const ShopStamp = () => (
  <svg
    className="sw-stamp"
    viewBox="0 0 60 60"
    fill="none"
    stroke={BERRY}
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <circle cx="30" cy="30" r="25.5" stroke={STRAWBERRY} strokeWidth="6" strokeDasharray="0 6.676" />
    <circle cx="30" cy="30" r="25" fill={STRAWBERRY} stroke="none" />
    <circle cx="30" cy="30" r="21.5" stroke={ICING} strokeWidth="1.3" />
    <circle cx="30" cy="30" r="18.5" stroke={ICING} strokeWidth="1.5" strokeDasharray="0 3.632" />
    <g fill={ICING}>
      <path d="m20.5 32 2.5 10h14l2.5-10z" />
      <path d="M19 32a3.6 3.6 0 0 1 1.5-6.5c0-6 4.5-9 9.5-9.5 5 .5 9.5 3.5 9.5 9.5A3.6 3.6 0 0 1 41 32z" />
    </g>
    <path d="m27 35.5.6 4M33 35.5l-.6 4M24 25.5q6 3 12 0" />
    <path d="M30 17.5 27.6 15a1.7 1.7 0 0 1 2.4-2.3 1.7 1.7 0 0 1 2.4 2.3z" fill={BERRY} strokeWidth="1" />
  </svg>
);

/** Icing running down from the top of a wall, `n` drops wide. */
function Icing({ x, y, width, n, fill = ICING }: { x: number; y: number; width: number; n: number; fill?: string }) {
  const w = width / n;
  const drops = Array.from(
    { length: n },
    (_, i) => `v${i % 2 ? 0.8 : 2.4}a${w / 2} ${w / 2} 0 0 1-${w} 0v-${i % 2 ? 0.8 : 2.4}`,
  );
  return (
    <>
      <path d={`M${x} ${y}h${width}${drops.join('')}z`} fill={CRUST} opacity=".45" transform="translate(0 .9)" />
      <path d={`M${x} ${y - 1.2}h${width}v1.2${drops.join('')}z`} fill={fill} />
    </>
  );
}

/** A wall of gingerbread, with its darker edge and a line of piped icing at the bottom. */
function Wall({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return (
    <>
      <rect x={x} y={y} width={width} height={height} fill={BISCUIT} />
      <path d={`M${x + width - 2.2} ${y}h2.2v${height}h-2.2z`} fill={CRUST} opacity=".5" />
      <path
        d={`M${x + 0.8} ${y + height - 0.6}h${width - 1.6}`}
        stroke={ICING}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="0 1.9"
      />
    </>
  );
}

/** A dome of icing on (x, y), `w` wide on each side, with a sugar pearl on top. */
function Dome({ x, y, w, fill, shade }: { x: number; y: number; w: number; fill: string; shade: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${w / 10})`}>
      <path d="M-10 0C-11-9-3-11 0-20 3-11 11-9 10 0z" fill={fill} />
      <path d="M10 0C11-9 3-11 0-20 2-10 5-8 4 0z" fill={shade} opacity=".55" />
      <path
        d="M-7-2.5c0-4 2.5-6 4.5-8.5"
        stroke="#fff"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity=".75"
        fill="none"
      />
      <circle cy="-20.5" r="2" fill={CARAMEL} />
      <circle cx="-.6" cy="-21.1" r=".6" fill="#fff" />
    </g>
  );
}

/** An arched window, lit from inside. */
const ArchWindow = ({ x, y }: { x: number; y: number }) => (
  <g stroke={ICING} strokeWidth="1">
    <path d={`M${x - 2.4} ${y + 6}V${y}a2.4 2.4 0 0 1 4.8 0v6z`} fill={HONEY} />
    <path d={`M${x} ${y - 2.4}v8.4M${x - 2.4} ${y + 1.6}h4.8`} strokeWidth=".6" />
  </g>
);

function Tower({ x }: { x: number }) {
  return (
    <g>
      <Wall x={x - 6} y={51} width={12} height={36} />
      <Dome x={x} y={51} w={8.2} fill={STRAWBERRY} shade={BERRY} />
      <Icing x={x - 7} y={51} width={14} n={5} />
      <ArchWindow x={x} y={62} />
      {[MINT, CARAMEL, STRAWBERRY].map((fill, i) => (
        <circle key={fill} cx={x - 3 + i * 3} cy="76" r="1.2" fill={fill} stroke={ICING} strokeWidth=".4" />
      ))}
    </g>
  );
}

/** A cloud of candyfloss. */
function Cloud({ x, y, fill, scale = 1 }: { x: number; y: number; fill: string; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={fill} opacity=".8">
      <circle cx="-6.5" cy="1" r="4" />
      <circle cx="-1" cy="-2" r="5.5" />
      <circle cx="5.5" cy="0" r="4.6" />
      <rect x="-10.5" y="1" width="20.6" height="4.6" rx="2.3" />
      <path
        d="M-4-3.5a3 3 0 0 1 4.5-1.5M3.5-1.5a2.6 2.6 0 0 1 3.5-.6M-8 1a2 2 0 0 1 2-1.5"
        stroke="#fff"
        strokeWidth=".9"
        strokeLinecap="round"
        fill="none"
        opacity=".8"
      />
    </g>
  );
}

function Lollipop({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g>
      <path d={`M${x} ${y}V88`} stroke={ICING} strokeWidth="1.3" strokeLinecap="round" />
      <circle cx={x} cy={y} r="4.2" fill={fill} />
      <path
        d={`M${x} ${y}a1.2 1.2 0 0 1 2 1 2.6 2.6 0 0 1-4.6-.5 3.2 3.2 0 0 1 5.5-2.3`}
        stroke="#fff"
        strokeWidth=".9"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function Biscuit({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 4})`}>
      <circle r="4" fill="#d9a066" stroke={CRUST} strokeWidth=".6" />
      <path
        d="M-1.5-1.5h.1M1.6-.6h.1M-.4 1.6h.1M1.8 1.9h.1M-2.4.7h.1"
        stroke={COCOA}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </g>
  );
}

/** The doily of a cake: a disc of paper lace, with its holes and a scalloped edge. */
function Doily() {
  return (
    <g className="sw-doily" fill="none" strokeLinecap="round">
      <circle cx="50" cy="51" r="44" stroke="var(--lace)" strokeWidth="6" strokeDasharray="0 6.911" />
      <circle cx="50" cy="51" r="44" fill="var(--lace)" />
      <g stroke="var(--lace-hole)">
        <circle cx="50" cy="51" r="44.5" strokeWidth="1.8" strokeDasharray="0 6.99" />
        <circle cx="50" cy="51" r="40.5" strokeWidth="2.6" strokeDasharray="0 5.3" />
        <circle cx="50" cy="51" r="37.5" strokeWidth=".5" />
        <circle cx="50" cy="51" r="34.5" strokeWidth="1.5" strokeDasharray="1.6 3.819" />
        <circle cx="50" cy="51" r="31.5" strokeWidth=".5" />
      </g>
    </g>
  );
}

const SPRINKLES = [STRAWBERRY, MINT, CARAMEL, '#b9a3dc', STRAWBERRY, MINT, CARAMEL, '#a9cfe8'];

/** Behind the decks and the dice: the castle on its doily, and some slow sprinkles. */
export function CakeCastle() {
  return (
    <div className="br-scene" aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice">
        <Doily />
        <Cloud x={12} y={44} fill="#f8cbd7" />
        <Cloud x={89} y={40} fill="#cfe9e2" />
        <Cloud x={9} y={68} fill="#cfe9e2" scale={0.8} />
        <Cloud x={92} y={64} fill="#f8cbd7" scale={0.85} />
        <ellipse cx="50" cy="89" rx="44" ry="7" fill={CARAMEL} opacity=".5" />
        <ellipse cx="50" cy="87.5" rx="43" ry="6.5" fill={MINT} />
        <ellipse cx="50" cy="87" rx="39" ry="5" fill={ICING} opacity=".45" />
        <Lollipop x={14} y={76} fill={CARAMEL} />
        <Lollipop x={86} y={76} fill={STRAWBERRY} />
        <Tower x={26} />
        <Tower x={74} />
        {/* The tiers of the cake, from the top. */}
        <path
          d="M50 11V4.5q3-1.5 6 .5 2 1 4 0-1 2.5 0 4.5-2 1-4 0-3-2-6-.5"
          fill={STRAWBERRY}
          stroke={CARAMEL}
          strokeWidth=".8"
        />
        <Wall x={42} y={31} width={16} height={15} />
        <Dome x={50} y={31} w={10} fill={MINT} shade="#6fae9f" />
        <Icing x={41} y={31} width={18} n={7} />
        <circle cx="50" cy="39.5" r="2.8" fill={HONEY} stroke={ICING} strokeWidth="1.1" />
        <path d="M50 37.5v2l1.3.9" stroke={COCOA} strokeWidth=".6" strokeLinecap="round" fill="none" />
        <Wall x={36} y={46} width={28} height={16} />
        <Icing x={35} y={46} width={30} n={9} fill="#f8cbd7" />
        {[41, 47, 53, 59].map((x, i) => (
          <path
            key={x}
            d={`M${x} 58l-2.2-2.2a1.5 1.5 0 0 1 2.2-2 1.5 1.5 0 0 1 2.2 2z`}
            fill={[STRAWBERRY, MINT, MINT, STRAWBERRY][i]}
            stroke={ICING}
            strokeWidth=".5"
          />
        ))}
        <Wall x={30} y={62} width={40} height={26} />
        <Icing x={29} y={62} width={42} n={13} />
        {[36, 64].map((x) => (
          <g key={x} stroke={ICING}>
            <circle cx={x} cy="74" r="3.3" fill={HONEY} strokeWidth="1.2" />
            <path d={`M${x} 70.7v6.6M${x - 3.3} 74h6.6`} strokeWidth=".7" />
          </g>
        ))}
        {/* The door, between two candy canes. */}
        <path d="M44.5 88V77.5a5.5 5.5 0 0 1 11 0V88z" fill={COCOA} stroke={ICING} strokeWidth="1.2" />
        <path d="M47.2 86v-8a2.8 2.8 0 0 1 5.6 0v8z" fill="#7f4e36" />
        <circle cx="53.5" cy="81.5" r=".8" fill={CARAMEL} />
        {[
          [41.5, 'a1.8 1.8 0 0 0-3.6 0'],
          [58.5, 'a1.8 1.8 0 0 1 3.6 0'],
        ].map(([x, hook]) => (
          <g key={x} fill="none" strokeWidth="1.6">
            <path d={`M${x} 88V80${hook}`} stroke={ICING} strokeLinecap="round" />
            <path d={`M${x} 88V80${hook}`} stroke={BERRY} strokeDasharray="1.1 1.3" />
          </g>
        ))}
        <Biscuit x={19.5} y={87.5} r={4} />
        <Biscuit x={24.5} y={90} r={2.6} />
        <Biscuit x={81} y={88} r={4} />
        <Biscuit x={75.5} y={90.5} r={2.4} />
      </svg>
      {SPRINKLES.map((color, i) => (
        <span
          key={i}
          className={`br-sprinkle ${i % 3 === 2 ? 'drop' : ''}`}
          style={
            {
              left: `${6 + i * 12.5}%`,
              background: color,
              '--tilt': `${i * 47}deg`,
              animationDuration: `${30 + (i % 4) * 5}s`,
              animationDelay: `${i * -8.3}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
