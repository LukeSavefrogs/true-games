import { DressedGoose, Drawing, type DrawingProps, Palm, Waves } from './drawing';

/* Treasure Island: a sea chart. The colours of the paper and the sea are in boards.css. */

/** A red parrot. */
export const Parrot = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M9 13C8 6 13 2 18 3c5 1 7 5 6 10 0 8-3 12-8 14l-4 3 1-6c-3-3-4-7-4-11z" fill="#d93a32" />
    <path d="M12 14c5 0 8 4 7 10-5-1-8-5-7-10z" fill="#2f7fd0" />
    <path d="M12.5 17.5c3 0 5 2 5.5 5" stroke="#ffd23f" strokeWidth="1.8" />
    <path d="M23 6c4 0 5 3 3.5 6-1-2-2.5-2.5-4-2.5z" fill="#ffd23f" />
    <circle cx="19.5" cy="7.5" r="2" fill="#fff" />
    <circle cx="20" cy="7.5" r=".8" fill="currentColor" />
  </Drawing>
);

/** A small sailing ship. */
export const Sails = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M3 22h26c-1 4-3 6-6 6H9c-3 0-5-2-6-6z" fill="#8a5227" />
    <path d="M16 3v19" />
    <path d="M8 6c5 2 11 2 16 0 2 4 2 8 0 12-5-2-11-2-16 0 2-4 2-8 0-12z" fill="#fff7e2" />
    <path d="M13 9l6 6M19 9l-6 6" stroke="#d93a32" strokeWidth="2" />
  </Drawing>
);

/** Two crossed cutlasses. */
export const Boarding = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M6 4c3 8 8 14 17 20l-2 2C12 21 6 13 6 4zM26 4c-3 8-8 14-17 20l2 2c9-5 15-13 15-22z" fill="#dfe6ea" />
    <path d="M18 26l8-6M14 26l-8-6" stroke="#b9862c" strokeWidth="2.6" />
    <path d="M23 24l5 5M9 24l-5 5" stroke="#6b3b1c" strokeWidth="3" />
  </Drawing>
);

/** A cannon with its ball. */
export const Cannon = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M5 12l17-6 4 8-17 8c-5 0-7-7-4-10z" fill="#39465a" />
    <path d="M21 5l3-1 4 9-3 1.5z" fill="#55657d" />
    <circle cx="12" cy="23" r="6" fill="#a8652f" />
    <circle cx="12" cy="23" r="1.8" fill="#ffd23f" />
    <path d="M12 17v12M6 23h12" strokeWidth=".8" />
    <circle cx="27" cy="20" r="2.6" fill="#20262f" />
  </Drawing>
);

/** A treasure map. */
export const TreasureMap = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M3 7l9-3 8 3 9-3v21l-9 3-8-3-9 3z" fill="#f1d592" />
    <path d="M12 4v21M20 7v21" stroke="#b98b43" strokeWidth=".8" />
    <path d="M6 21c3-5 6 0 9-4s1-6 6-6" strokeDasharray="2.5 2.5" strokeWidth="1.6" />
    <path d="M22 14l5 5M27 14l-5 5" stroke="#d93a32" strokeWidth="2.4" />
  </Drawing>
);

/** A purple kraken. */
export const Kraken = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M8 19C4 6 10 2 16 2s12 4 8 17z" fill="#a44a9b" />
    <path
      d="M9 18c-1 5-3 7-6 7M13 19c0 6-2 8-4 10M19 19c0 6 2 8 4 10M23 18c1 5 3 7 6 7M16 19v9"
      stroke="currentColor"
      strokeWidth="4.2"
    />
    <path
      d="M9 18c-1 5-3 7-6 7M13 19c0 6-2 8-4 10M19 19c0 6 2 8 4 10M23 18c1 5 3 7 6 7M16 19v9"
      stroke="#a44a9b"
      strokeWidth="2.6"
    />
    <circle cx="12.5" cy="13" r="2.6" fill="#fff" />
    <circle cx="19.5" cy="13" r="2.6" fill="#fff" />
    <circle cx="13" cy="13.5" r="1.1" fill="currentColor" />
    <circle cx="19" cy="13.5" r="1.1" fill="currentColor" />
  </Drawing>
);

/** A whirlpool. */
export const Whirlpool = (props: DrawingProps) => (
  <Drawing {...props}>
    <ellipse cx="16" cy="16" rx="14" ry="12" fill="#2f8fae" />
    <path d="M26 16c0 6-5 8-10 8S7 21 7 16s4-7 9-7 7 3 7 6-3 5-6 5-5-2-5-4 2-3 4-3" stroke="#e6fbff" strokeWidth="2" />
  </Drawing>
);

/** A palm on an islet. */
export const Desert = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M2 24c5-3 23-3 28 0-2 4-26 4-28 0z" fill="#f3d37f" />
    <path d="M15 23c0-6 1-10 4-14" stroke="currentColor" strokeWidth="4" />
    <path d="M15 23c0-6 1-10 4-14" stroke="#a8652f" strokeWidth="2.2" />
    <path
      d="M19 9c-4-5-9-4-12 0 4-1 8-1 12 0zM19 9c-5 0-8 3-8 7 3-3 5-5 8-7zM19 9c2-5 7-6 10-2-4 0-7 0-10 2zM19 9c5 0 8 3 7 8-2-4-4-6-7-8z"
      fill="#3f9a56"
    />
  </Drawing>
);

/** A raised hand. */
export const Mutiny = (props: DrawingProps) => (
  <Drawing {...props}>
    <path
      d="M9 14V8a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v8c0 5-3 7-4 8v5H12v-5c-3-2-5-5-6-9-.5-2 2-3 3-2z"
      fill="#eab98a"
    />
    <path d="M13 8v6M17 7v7M21 9v5" />
    <path d="M11 25h11v4H11z" fill="#d93a32" />
  </Drawing>
);

/** A singing mermaid. */
export const Siren = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M9 27c-3-8-2-20 7-20s10 12 7 20z" fill="#d9682d" />
    <circle cx="16" cy="13" r="5" fill="#f3cda4" />
    <path d="M11 12c2-4 8-4 10 0" fill="#d9682d" />
    <path d="M8 30c0-8 3-11 8-11s8 3 8 11z" fill="#2ba08d" />
    <path d="M11 25c2 2 3 2 5 0 2 2 3 2 5 0" stroke="#d6fff4" />
    <path d="M27 4v7M27 4l3 1M3 8v6M3 8l3 1" stroke="#c0467c" strokeWidth="1.8" />
    <circle cx="25.8" cy="11.5" r="1.5" fill="#c0467c" stroke="none" />
    <circle cx="1.9" cy="14.5" r="1.5" fill="#c0467c" stroke="none" />
  </Drawing>
);

/** The black flag. */
export const Flag = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M5 2v28" strokeWidth="2.4" />
    <path d="M6 4c7 3 15-3 23 0v17c-8-3-16 3-23 0z" fill="#232b38" />
    <path d="M12 11c0-6 11-6 11 0 0 2-1 3-2 4v3h-7v-3c-1-1-2-2-2-4z" fill="#fff" />
    <circle cx="15" cy="11" r="1.5" fill="#232b38" />
    <circle cx="20" cy="11" r="1.5" fill="#232b38" />
  </Drawing>
);

/** The rays of the compass rose, all over the chart. */
const RAYS = Array.from({ length: 8 }, (_, k) => {
  const [x, y] = [400 * Math.cos((k * Math.PI) / 8), 400 * Math.sin((k * Math.PI) / 8)];
  return `M${(178 + x).toFixed(1)} ${(270 + y).toFixed(1)}L${(178 - x).toFixed(1)} ${(270 - y).toFixed(1)}`;
}).join('');

const WAVES = [
  [46, 100],
  [48, 180],
  [50, 300],
  [46, 350],
  [104, 110],
  [102, 230],
  [104, 300],
  [104, 170],
  [240, 80],
  [242, 300],
  [238, 350],
  [160, 364],
  [110, 360],
  [242, 210],
  [160, 215],
  [160, 60],
  [106, 40],
  [44, 230],
] as const;

export const PiratesScene = () => (
  <>
    <rect width="300" height="420" fill="var(--gp-sea)" />
    <path d={RAYS} stroke="var(--gp-ray)" strokeWidth=".6" />
    <path d="M0 0h300v420H0zM7 7v406h286V7z" fill="var(--gp-paper)" fillRule="evenodd" />
    <path d="M7 7h286v406H7z" fill="none" stroke="#6b4a2f" />
    <Waves at={WAVES} stroke="var(--gp-foam)" />
  </>
);

/** The island of the treasure, and the kraken that guards it. */
export const PiratesGoal = () => (
  <>
    <path d="M158 150c-6-30 18-68 48-66 34-2 50 26 46 56-2 30-20 48-46 46-26 2-44-12-48-36z" fill="var(--gp-shore)" />
    <path d="M164 148c-4-26 16-58 42-57 29-1 43 23 40 49-3 26-18 41-40 40-23 1-38-10-42-32z" fill="var(--gp-sand)" />
    <path d="M176 122c6-20 22-26 34-25 18 0 28 14 27 28-16 10-46 10-61-3z" fill="#5da05a" />
    <Palm x={180} y={120} s={1.5} />
    <Palm x={230} y={118} s={1.4} />
    <path d="M186 164l12 12M198 164l-12 12" stroke="#c22f22" strokeWidth="4.5" strokeLinecap="round" />
    <g stroke="#4a3222">
      <path d="M215 160h24v14h-24z" fill="#a8652f" />
      <path d="M215 160c0-9 24-9 24 0z" fill="#8a5227" />
      <path d="M218 159c4-5 14-5 18 0zM225 158h4v6h-4z" fill="#ffd23f" />
    </g>
    <DressedGoose x="182" y="108" width="46" height="46">
      <path d="M20 5.2C21 1.5 28 .8 29.5 4.6 27 3.8 23 4 20 5.2z" fill="#26313f" />
      <circle cx="24.8" cy="3.3" r=".8" fill="#fff" stroke="none" />
      <path d="M21.5 11.5c1.5 1 3 1 4.3.2l.2 2c-1.5 1-3.2 1-4.6 0z" fill="#d8493c" />
    </DressedGoose>
    <Kraken x="158" y="252" width="46" height="46" />
  </>
);
