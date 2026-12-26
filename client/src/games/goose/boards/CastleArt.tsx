import { DressedGoose, Drawing, type DrawingProps, Stars } from './drawing';
import { CASTLE } from './layouts';

/* The Haunted Castle: a tower to climb room by room, in the night. */

/** A door on a flight of stairs. */
export const Passage = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M4 30V13C4 6 9 2 16 2s12 4 12 11v17z" fill="#8a7f9e" />
    <path d="M9 30V14c0-4 3-7 7-7s7 3 7 7v16z" fill="#ffd66b" />
    <path d="M9 30v-3h4v-4h4v-4h3v-4h3v15z" fill="#6b4a8a" />
  </Drawing>
);

/** A black cat. */
export const Cat = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M22 28c7 0 8-7 5-11" strokeWidth="4.5" />
    <path d="M8 29c-1-8 1-12 6-13 6 0 10 4 9 13z" fill="#2a2238" />
    <path d="M5 3l5 3h6l5-3v9c0 5-4 7-8 7s-8-2-8-7z" fill="#2a2238" />
    <ellipse cx="9.8" cy="11" rx="1.9" ry="2.3" fill="#ffd66b" />
    <ellipse cx="16.2" cy="11" rx="1.9" ry="2.3" fill="#ffd66b" />
    <path d="M9.8 9.5v3M16.2 9.5v3" strokeWidth="1.2" />
  </Drawing>
);

/** A lit candle. */
export const Candle = (props: DrawingProps) => (
  <Drawing {...props}>
    <circle cx="16" cy="8" r="8" fill="#ffd66b" fillOpacity=".45" stroke="none" />
    <path d="M16 1c4 5 4 10 0 10s-4-5 0-10z" fill="#ff9b3d" />
    <path d="M12 13h8v11h-8z" fill="#fff7e2" />
    <path d="M12 13c0 4 2 3 2 6" />
    <path d="M6 23h20c0 4-4 6-10 6S6 27 6 23z" fill="#c69232" />
    <circle cx="27" cy="23.5" r="2.5" />
  </Drawing>
);

/** A bubbling flask. */
export const Potion = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M12 3h8v3h-1v6c5 2 8 6 8 10 0 5-4 8-11 8S5 27 5 22c0-4 3-8 8-10V6h-1z" fill="#e6f3f0" />
    <path d="M6 20c6-3 13 3 20 0 1 7-3 10-10 10S5 27 6 20z" fill="#4fd36b" />
    <circle cx="12" cy="25" r="1.8" fill="#d5ffd9" />
    <circle cx="19" cy="24" r="1.2" fill="#d5ffd9" />
    <path d="M12 2h8v3h-8z" fill="#a8652f" />
  </Drawing>
);

/** An open trapdoor. */
export const Trapdoor = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M4 9h24v5H4z" fill="#0f0a1a" />
    <path d="M4 14l3 13 8-3 0-10zM28 14l-3 13-8-3 0-10z" fill="#a8652f" />
    <path d="M8 15l2 10M24 15l-2 10" stroke="#5e3413" />
    <path d="M16 1v7M12.5 5l3.5 4 3.5-4" stroke="#ff5d5d" strokeWidth="2.4" />
  </Drawing>
);

/** A spider on its web. */
export const Web = (props: DrawingProps) => (
  <Drawing {...props}>
    <g stroke="#f1ecfa" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" fill="none">
      <path d="M16 2v28M2 16h28M6 6l20 20M26 6L6 26" strokeWidth="1.2" />
      <path
        d="M16 9l5 2 2 5-2 5-5 2-5-2-2-5 2-5zM16 4l8.5 3.5L28 16l-3.5 8.5L16 28l-8.5-3.5L4 16l3.5-8.5z"
        strokeWidth="1.2"
      />
      <g stroke="currentColor">
        <path d="M17 18l-6-2M17 20l-6 2M23 18l6-2M23 20l6 2" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="20" cy="19" r="4" fill="#d93a5a" />
      </g>
    </g>
  </Drawing>
);

/** A mirror. */
export const Mirror = (props: DrawingProps) => (
  <Drawing {...props}>
    <ellipse cx="16" cy="13" rx="10" ry="12" fill="#c69232" />
    <ellipse cx="16" cy="13" rx="7" ry="9" fill="#bfe8f7" />
    <path d="M12 10l5-5M12 16l8-8" stroke="#fff" strokeWidth="1.8" />
    <path d="M14 25h4v5h-4z" fill="#c69232" />
  </Drawing>
);

/** A helmet. */
export const Armor = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M6 16C6 6 11 4 16 4s10 2 10 12l-2 12-8 2-8-2z" fill="#aeb7c6" />
    <path d="M8 14h16v4H8z" fill="#1c1529" />
    <path d="M16 14v15M11 22v4M21 22v4" />
    <path d="M16 4c0-4 6-4 7 0-3-1-5 0-7 2z" fill="#d93a5a" />
  </Drawing>
);

/** The ghost. */
export const Ghost = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M5 30V14C5 6 10 2 16 2s11 4 11 12v16l-4-3-3.5 3-3.5-3-3.5 3L9 27z" fill="#f4f0ff" />
    <ellipse cx="12" cy="13" rx="2" ry="3" fill="currentColor" />
    <ellipse cx="20" cy="13" rx="2" ry="3" fill="currentColor" />
    <ellipse cx="16" cy="20" rx="2.5" ry="3" fill="currentColor" />
  </Drawing>
);

// biome-ignore format: a list of numbers, better on few lines
const STARS = [
[39, 63, 0.8], [89, 79, 1.1], [7, 55, 0.6], [278, 79, 0.6], [82, 18, 1.2], [89, 62, 0.8], [193, 62, 1.0], [38, 77, 0.6], [160, 36, 0.6], [159, 48, 0.7], [222, 60, 0.4], [77, 47, 1.1], [264, 56, 0.4], [232, 44, 0.9], [211, 64, 0.8], [271, 40, 0.7], [253, 22, 0.6], [247, 9, 1.1], [207, 45, 0.6], [233, 91, 0.5], [144, 56, 0.8], [100, 18, 0.9], [242, 10, 0.6], [244, 80, 0.9], [11, 73, 1.2], [297, 71, 0.4], [251, 24, 0.9], [283, 72, 0.5], [89, 92, 0.5], [183, 43, 0.5], [186, 7, 0.5], [114, 10, 0.4], [172, 75, 1.1], [42, 45, 0.7],
] as const;

const STONE = '#45375f';
const TOWER = '#5a4a78';

const Merlons = ({ x, w, y, fill }: { x: number; w: number; y: number; fill: string }) => (
  <path d={Array.from({ length: Math.floor(w / 9) }, (_, k) => `M${x + k * 9} ${y}h6v-6h-6z`).join('')} fill={fill} />
);

/** The stairs from each floor to the next, on alternate sides. */
const Stairs = () =>
  Array.from({ length: CASTLE.floors - 1 }, (_, floor) => {
    const x = floor % 2 ? CASTLE.x - 16 : CASTLE.x + CASTLE.w;
    const y = CASTLE.bottom - (floor + 1) * CASTLE.h;
    return (
      <g key={floor}>
        <path d={`M${x} ${y + CASTLE.h}V${y - CASTLE.h + 10}h16V${y + CASTLE.h}z`} fill={TOWER} />
        <path
          d={Array.from({ length: 6 }, (_, k) => `M${x + 3} ${y + 26 - k * 9}h10`).join('')}
          stroke="#c9b8e8"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    );
  });

export const CastleScene = () => (
  <>
    <rect width="300" height="420" fill="#2d2450" />
    <Stars at={STARS} />
    <circle cx="66" cy="46" r="27" fill="#ffe9a8" />
    <circle cx="58" cy="40" r="4" fill="#eed58a" />
    <circle cx="74" cy="54" r="5.5" fill="#eed58a" />
    {[
      [104, 30],
      [150, 46],
      [24, 30],
      [160, 20],
    ].map(([x, y]) => (
      <path
        key={x}
        transform={`translate(${x} ${y})`}
        d="M0 0c-2-4-6-5-10-3 3 1 3 3 3 5 2-1 4-1 7 2 3-3 5-3 7-2 0-2 0-4 3-5-4-2-8-1-10 3z"
        fill="#140e22"
      />
    ))}
    <path d="M0 420V330q14-16 30 0V420zM300 420V320q-14-12-28 0V420z" fill="#1b1430" />
    <Stairs />
    <path d="M22 112h256V410H22zM30 112V84h28v28zM112 112V76h26v36z" fill={STONE} />
    <Merlons x={24} w={170} y={112} fill={STONE} />
    <path d="M26 84L44 54 62 84zM108 76l17-32 17 32z" fill="#7a3f8f" />
    <path d="M41 102v-6a3 3 0 0 1 6 0v6zM122 98v-6a3 3 0 0 1 6 0v6z" fill="#ffd66b" />
    <path d="M0 410h300v10H0z" fill="#140e22" />
  </>
);

/** The top of the tower, with the light on. */
export const CastleGoal = () => (
  <>
    <path d="M194 113V44h72v69z" fill={TOWER} />
    <path d="M186 46L230 4l44 42z" fill="#a5488f" />
    <path d="M230 4v-3" stroke="#ffd66b" strokeWidth="2" />
    <path d="M203 112V74c0-32 54-32 54 0v38z" fill="#ffe08a" />
    <DressedGoose x="205" y="68" width="42" height="42">
      <path d="M21.8 5.5C23 1 27 .5 28 4.5z" fill="#7a4bb0" />
      <path d="M27.5 2.8l3 .6" />
      <circle cx="31" cy="3.6" r="1.1" fill="#ffd66b" />
      <path d="M9 22l0-5M7 17h4v4H7z" fill="#ffd66b" />
    </DressedGoose>
    <Merlons x={188} w={86} y={116} fill={TOWER} />
  </>
);
