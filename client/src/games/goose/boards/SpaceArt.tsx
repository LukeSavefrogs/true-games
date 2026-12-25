import { DressedGoose, Drawing, type DrawingProps, Stars } from './drawing';

/* Goose in Space: an orbit around the Moon. */

/** A rocket. */
export const Rocket = (props: DrawingProps) => (
  <Drawing {...props}>
    <g transform="rotate(40 16 16)">
      <path d="M12 24h8l-4 8z" fill="#ffb02e" />
      <path d="M10 16l-5 7 5 1zM22 16l5 7-5 1z" fill="#ff5d5d" />
      <path d="M16 0c6 5 7 14 5 24H11C9 14 10 5 16 0z" fill="#f5f7ff" />
      <circle cx="16" cy="11" r="3" fill="#4cc3ff" />
    </g>
  </Drawing>
);

/** One more die. */
export const Booster = (props: DrawingProps) => (
  <Drawing {...props}>
    <rect x="3" y="12" width="15" height="15" rx="3.5" fill="#fff" transform="rotate(-10 10 20)" />
    <g fill="currentColor" stroke="none">
      <circle cx="7.5" cy="17.5" r="1.5" />
      <circle cx="11" cy="19.5" r="1.5" />
      <circle cx="14" cy="22" r="1.5" />
    </g>
    <path d="M23 3v13M16.5 9.5h13" stroke="currentColor" strokeWidth="6" />
    <path d="M23 3v13M16.5 9.5h13" stroke="#43d17c" strokeWidth="3.6" />
  </Drawing>
);

/** A shooting star. */
export const Star = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M2 29L15 16M4 22l7-7M10 30l7-7" stroke="#ffb02e" strokeWidth="2.2" />
    <path d="M20 3l2.7 6 6.3.7-4.7 4.3 1.3 6.3-5.6-3.2-5.6 3.2 1.3-6.3L11 9.7l6.3-.7z" fill="#ffe066" />
  </Drawing>
);

/** A shield. */
export const Shield = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M16 2l12 4v9c0 8-5 12-12 15C9 27 4 23 4 15V6z" fill="#2fb8a6" />
    <path d="M16 6l8 2.5V15c0 5-3 8-8 10.5C11 23 8 20 8 15V8.5z" fill="#d8fff8" />
    <path d="M11.5 15l3.5 3.5 6-7" stroke="#0c7a6b" strokeWidth="2.6" />
  </Drawing>
);

/** A tunnel through space. */
export const Wormhole = (props: DrawingProps) => (
  <Drawing {...props}>
    <ellipse cx="16" cy="16" rx="14" ry="13" fill="#5a35c9" />
    <ellipse cx="16" cy="16" rx="10" ry="9" fill="#8f5bff" />
    <ellipse cx="16" cy="16" rx="6" ry="5.2" fill="#ff7ad1" />
    <ellipse cx="16" cy="16" rx="2.6" ry="2.2" fill="#fff" />
  </Drawing>
);

/** A black hole with its ring. */
export const Blackhole = (props: DrawingProps) => (
  <Drawing {...props}>
    <ellipse cx="16" cy="16" rx="15" ry="6" fill="#ff9b3d" transform="rotate(-20 16 16)" />
    <ellipse cx="16" cy="16" rx="11.5" ry="3.6" fill="#ffe08a" stroke="none" transform="rotate(-20 16 16)" />
    <circle cx="16" cy="15.5" r="7.5" fill="#0a0716" />
  </Drawing>
);

/** Three rocks. */
export const Asteroids = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M4 9l7-5 8 3 2 8-6 6-9-2z" fill="#a58f86" />
    <circle cx="10" cy="10" r="2.2" fill="#7d675f" />
    <circle cx="15.5" cy="14.5" r="1.5" fill="#7d675f" />
    <path d="M20 21l5-2 4 4-2 6-6 0z" fill="#8d776e" />
    <path d="M6 24l4-1 2 4-4 2z" fill="#8d776e" />
  </Drawing>
);

/** One die minus the other. */
export const Gravity = (props: DrawingProps) => (
  <Drawing {...props}>
    <rect x="3" y="3" width="13" height="13" rx="3" fill="#fff" transform="rotate(-14 9 9)" />
    <rect x="16" y="15" width="13" height="13" rx="3" fill="#fff" transform="rotate(16 22 21)" />
    <g fill="currentColor" stroke="none">
      <circle cx="9.5" cy="9.5" r="1.7" />
      <circle cx="20" cy="18.5" r="1.5" />
      <circle cx="25" cy="24.5" r="1.5" />
    </g>
    <path d="M4 25h8" stroke="#ff5d5d" strokeWidth="3" />
  </Drawing>
);

/** An oxygen tank. */
export const Oxygen = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M9 9h8v18a4 4 0 0 1-8 0z" fill="#f5f7ff" />
    <path d="M9 20h8v7a4 4 0 0 1-8 0z" fill="#ff5d5d" />
    <path d="M11 5h4v4h-4z" fill="#9aa6c4" />
    <path d="M15 6c8-3 11 3 10 10" />
    <circle cx="25" cy="20" r="4" fill="#ffe066" />
    <path d="M25 20l2-2" />
  </Drawing>
);

/** A flying saucer with its beam. */
export const Alien = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M11 17h10l5 13H6z" fill="#b8ff8a" fillOpacity=".75" stroke="none" />
    <path d="M9 13c0-11 14-11 14 0z" fill="#a9e4ff" />
    <circle cx="16" cy="9.5" r="2.8" fill="#5fc94a" />
    <ellipse cx="16" cy="15" rx="14" ry="4.5" fill="#8f9bc4" />
    <circle cx="8" cy="15" r="1.2" fill="#ffe066" />
    <circle cx="16" cy="16.5" r="1.2" fill="#ffe066" />
    <circle cx="24" cy="15" r="1.2" fill="#ffe066" />
  </Drawing>
);

/** A pair of dice. */
export const Hyperspace = (props: DrawingProps) => (
  <Drawing {...props}>
    <rect x="2" y="6" width="14" height="14" rx="3" fill="#ffe066" />
    <rect x="16" y="13" width="14" height="14" rx="3" fill="#ffe066" />
    <g fill="currentColor" stroke="none">
      <circle cx="6" cy="10" r="1.5" />
      <circle cx="12" cy="16" r="1.5" />
      <circle cx="20" cy="17" r="1.5" />
      <circle cx="26" cy="23" r="1.5" />
    </g>
  </Drawing>
);

// biome-ignore format: a list of numbers, better on few lines
const STARS = [
[186, 310, 1.0], [280, 309, 1.1], [12, 196, 1.2], [194, 376, 0.5], [141, 105, 0.8], [172, 8, 0.6], [85, 382, 1.0], [50, 333, 0.5], [185, 55, 0.4], [259, 90, 0.6], [292, 364, 0.6], [286, 226, 0.9], [63, 393, 1.0], [287, 373, 0.6], [109, 72, 0.5], [22, 128, 0.9], [4, 284, 0.7], [94, 342, 0.8], [96, 202, 1.0], [20, 407, 0.4], [223, 353, 0.4], [235, 155, 0.9], [6, 22, 0.5], [284, 84, 1.0], [276, 393, 0.7], [107, 220, 1.0], [35, 313, 1.0], [256, 18, 1.2], [30, 144, 0.9], [273, 144, 1.1], [163, 132, 0.7], [55, 35, 0.5], [206, 416, 0.5], [17, 411, 0.8], [122, 101, 0.9], [246, 192, 0.7], [19, 382, 0.4], [148, 350, 0.5], [218, 396, 0.9], [235, 47, 0.7], [47, 353, 0.6], [136, 417, 1.1], [290, 191, 0.8], [217, 201, 0.6], [122, 64, 0.7], [294, 400, 0.9], [150, 143, 0.5], [83, 327, 1.1], [109, 328, 1.0], [207, 278, 1.0], [110, 295, 0.6], [146, 322, 1.0], [89, 394, 0.9], [174, 8, 0.8], [77, 281, 0.8], [243, 271, 1.0], [105, 270, 1.0], [246, 148, 1.1], [259, 288, 1.2], [284, 218, 0.8], [52, 349, 1.1], [143, 289, 1.0], [218, 74, 1.0], [174, 279, 0.7], [186, 324, 0.9], [215, 14, 0.5], [133, 272, 0.6], [205, 264, 0.4], [142, 97, 0.4], [42, 134, 0.5], [60, 18, 0.8], [115, 256, 0.9], [73, 377, 0.4], [122, 118, 0.7], [37, 347, 0.7], [14, 257, 0.5], [163, 144, 0.9], [285, 342, 0.7], [242, 269, 0.7], [45, 250, 0.9], [284, 404, 0.9], [106, 373, 0.4], [35, 237, 0.9], [44, 264, 1.1], [113, 182, 0.6], [89, 406, 0.7], [286, 381, 0.9], [79, 409, 0.8], [125, 135, 1.2], [148, 122, 0.8],
] as const;

export const SpaceScene = () => (
  <>
    <rect width="300" height="420" fill="#1d1650" />
    <ellipse cx="60" cy="380" rx="150" ry="90" fill="#3a2185" />
    <ellipse cx="260" cy="40" rx="130" ry="80" fill="#2a2a86" />
    <Stars at={STARS} />
    <circle cx="22" cy="24" r="30" fill="#ff8a5c" />
    <path d="M-6 16c18 8 40 6 56-2M-6 30c20 8 38 6 54-2" stroke="#ffb38a" strokeWidth="4" fill="none" />
    <g transform="translate(272 34) rotate(-18)" fill="none" strokeWidth="3">
      <circle r="17" fill="#ffd66b" />
      <path d="M-16-4c10 4 22 4 32 0" stroke="#e8a93d" />
      <path d="M-16 3c-16 6-10 11 6 9 18-2 38-11 32-16-2-2-6-1-8 0" stroke="#fff1c4" />
    </g>
    <g transform="translate(268 392)">
      <circle r="24" fill="#3fa7e0" />
      <path d="M-18-10c8-8 16-6 14 0s-8 4-6 10-8 4-10-2zM4 4c8-6 16-2 14 4s-8 12-14 8 0-6 0-12z" fill="#6fd38a" />
    </g>
    <Rocket x="6" y="376" width="34" height="34" />
  </>
);

/** The Moon, with the flag already planted. */
export const SpaceGoal = () => (
  <>
    <circle cx="150" cy="226" r="27" fill="#f4eed8" />
    <g fill="#d8cfb0">
      <circle cx="139" cy="236" r="5" />
      <circle cx="160" cy="240" r="3.5" />
      <circle cx="163" cy="220" r="4" />
    </g>
    <path d="M133 212v-26" stroke="#fff" strokeWidth="1.3" />
    <path d="M133 186h-13v8h13z" fill="#ff5d8f" />
    <DressedGoose x="130" y="180" width="42" height="42">
      <circle cx="25.5" cy="7" r="5.8" fill="#a9e4ff" fillOpacity=".35" />
      <path d="M21.5 3.8c.8-1 1.8-1.6 3-1.8" stroke="#fff" />
      <path d="M21 12.3h6.5v2H21z" fill="#ff8a3d" />
    </DressedGoose>
  </>
);
