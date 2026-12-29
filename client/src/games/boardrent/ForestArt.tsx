import type { ComponentProps, ReactNode } from 'react';
import type { GameIcon } from './themeIcon';

/*
 * The coloured drawings of the forest: the middle of the board, its corners, the
 * coin and the seal. The colours with a name are in boardrent.css, for the dark theme too.
 */

type DrawingProps = ComponentProps<GameIcon>;

const Drawing = ({ size = 24, ...props }: DrawingProps & { children: ReactNode }) => (
  <svg
    viewBox="0 0 48 48"
    width={size}
    height={size}
    fill="none"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  />
);

/** The start: an arch of twined branches with a lantern lit. */
export const LanternArch = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M10 45C8 26 11 10 24 9s16 17 14 36z" fill="#f3cf83" opacity=".45" />
    <circle cx="24" cy="26" r="11" fill="#ffdf8e" opacity=".6" />
    {/* The path through the arch. */}
    <path d="M21 34c1 4-5 6-7 11h20c-2-5-8-7-7-11z" fill="#e3c08c" />
    {/* Three branches, each around the others. */}
    <path d="M8 45C5 28 7 8 24 6.5S43 28 40 45" stroke="#4a3220" strokeWidth="5" />
    <path d="M8 45C5 28 7 8 24 6.5S43 28 40 45" stroke="#7d5a3a" strokeWidth="3.2" />
    <path
      d="M11 45c-6-7 1-11-3-18s5-9 4-14 8-2 12-6c4 4 11 1 12 6s8 8 4 14 3 11-3 18"
      stroke="#a57f56"
      strokeWidth="1.7"
    />
    <path d="M4 45c2-2 3-4 3-7M44 45c-2-2-3-4-3-7" stroke="#4a3220" strokeWidth="2" />
    <path
      d="M7 34q-6 0-7-6 7 0 7 6zM6 23q-6-2-5-8 6 2 5 8zM11 13Q6 9 9 4q5 4 2 9zM20 7q-3-5 2-7 3 4-2 7zM30 7q0-5 5-6 1 5-5 6zM38 14q0-6 6-7 1 6-6 7zM42 25q2-5 6-4-1 5-6 4zM41 36q2-5 7-4-2 5-7 4z"
      fill="#5f8060"
      stroke="#3f6044"
      strokeWidth=".6"
    />
    <g fill="#b84a39">
      <circle cx="13" cy="8" r="1.5" />
      <circle cx="42" cy="19" r="1.5" />
      <circle cx="5" cy="28" r="1.3" />
    </g>
    <path d="M24 9v6M21 18a3 3 0 0 1 6 0" stroke="#2b2118" strokeWidth="1.3" />
    <path d="M18.5 18h11l-1.2 13h-8.6z" fill="#ffe7a6" stroke="#2b2118" strokeWidth="1.5" />
    <path d="M17.5 18h13M19 31.5h10" stroke="#2b2118" strokeWidth="2.2" />
    <path d="M24 21c2.5 3 3 4 3 5.5a3 3 0 0 1-6 0c0-1.5 1-2.5 3-5.5z" fill="#d97a26" />
    <path d="M24 25c1 1.2 1.2 1.6 1.2 2.2a1.2 1.2 0 0 1-2.4 0c0-.6.2-1 1.2-2.2z" fill="#fff3c9" />
    <path d="M2 45.5h44" stroke="#5f8060" strokeWidth="2.5" />
  </Drawing>
);

const flower = (x: number, y: number, r: number, petals: string) => (
  <g key={x}>
    <path d={`M${x} ${y}q1 4 0 ${45 - y}`} stroke="#3f6044" strokeWidth="1.3" />
    <g fill={petals} stroke="#4a3220" strokeOpacity=".35" strokeWidth=".5">
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={x} cy={y - r} rx={r * 0.62} ry={r} transform={`rotate(${a} ${x} ${y})`} />
      ))}
    </g>
    <circle cx={x} cy={y} r={r * 0.55} fill="#d99b38" />
  </g>
);

/** The free parking: a small glade with logs and wild flowers. */
export const Glade = (props: DrawingProps) => (
  <Drawing {...props}>
    <circle cx="25" cy="18" r="16" fill="#f3cf83" opacity=".4" />
    {/* Bushes behind. */}
    <path
      d="M3 34c-3-4 0-9 4-8 0-6 7-8 10-4 2-5 10-5 12 0 4-4 10-1 10 4 5-1 8 4 5 8z"
      fill="#87a37c"
      stroke="#5f8060"
      strokeWidth=".8"
    />
    <ellipse cx="24" cy="38" rx="23" ry="8" fill="#6d8f63" />
    <path d="M5 36q8-4 18-3M27 42q9 1 16-3" stroke="#a9bf94" strokeWidth="1.2" />
    {/* Two logs, and one on top of them. */}
    <g stroke="#4a3220" strokeWidth="1.2">
      <path d="M8 29h16v8H8a3 4 0 0 1 0-8z" fill="#8f6a45" />
      <ellipse cx="24" cy="33" rx="3" ry="4" fill="#e3c08c" />
      <path d="M24 29h14v8H24" fill="#7d5a3a" />
      <ellipse cx="38" cy="33" rx="3" ry="4" fill="#e3c08c" />
      <path d="M16 21h15v8H16a3 4 0 0 1 0-8z" fill="#a57f56" />
      <ellipse cx="31" cy="25" rx="3" ry="4" fill="#efd3a4" />
    </g>
    <g stroke="#8f6a45" strokeWidth=".8">
      <ellipse cx="24" cy="33" rx="1.3" ry="2" />
      <ellipse cx="38" cy="33" rx="1.3" ry="2" />
      <ellipse cx="31" cy="25" rx="1.3" ry="2" />
    </g>
    <path d="M17 24h7M19 26.5h6M9 32h8M11 34.5h6M29 32h4" stroke="#4a3220" strokeWidth=".8" />
    {/* Moss on the top log. */}
    <path d="M15 22c1-3 4-2 5-3 2-1 3 1 5 0s4 0 4 2c-2 1-3 0-5 1s-4 0-5 1-3 0-4-1z" fill="#5f8060" />
    <path d="M3 45q0-4-2-6M3 45q1-4 3-5M22 45q0-3-2-5M22 45q1-3 3-4M46 45q0-3-2-5" stroke="#3f6044" />
    {flower(10, 38, 2.4, '#b84a39')}
    {flower(17, 41, 2, '#fff8e6')}
    {flower(32, 40, 2.4, '#fff8e6')}
    {flower(41, 38, 2.2, '#c98aa0')}
  </Drawing>
);

/** The prison: a cobweb in a cage of brambles, with a wooden sign. */
export const BrambleWeb = (props: DrawingProps) => (
  <Drawing {...props}>
    <g stroke="var(--br-thread)" strokeWidth=".9">
      <path d="M24 4v28M9 9l30 21M39 9 9 30M5 19h38" />
      <path d="M24 14q3 1 6 1.5 1 2 2 4-1 2-2 4-3 .5-6 1.5-3-1-6-1.5-1-2-2-4 1-2 2-4 3-.5 6-1.5zM24 9q5 2 10 2.5 2 4 4 8-2 4-4 7-5 1-10 3-5-2-10-3-2-3-4-7 2-4 4-8 5-.5 10-2.5z" />
    </g>
    {/* The canes of the cage, dark first, then their light. */}
    <g stroke="#4a3220" strokeWidth="3.4">
      <path d="M4 46C-1 32 8 24 4 5M44 46c5-14-4-22 0-41M3 8c11-8 29 3 42-2M15 46C9 34 19 22 13 5M33 46c6-12-4-24 2-41" />
    </g>
    <g stroke="#8f6a45" strokeWidth="1.4">
      <path d="M4 45C-1 32 8 24 4 5M44 45c5-13-4-22 0-40M4 7.5C15 0 32 11 44 6M15 45C9 34 19 22 13 6M33 45c6-12-4-24 2-39" />
    </g>
    <path
      d="m3 38-3-2M5 28l4-2M6 15l-4-2M45 38l3-2M43 28l-4-2M42 15l4-2M20 5l1-4M29 7l-1 4M13 30l-4 1M15 17l4-1M35 30l4 1M33 17l-4-1"
      stroke="#4a3220"
      strokeWidth="1.3"
    />
    <path
      d="M8 21q5-3 7 1-4 3-7-1zM40 23q-5-3-7 1 4 3 7-1zM24 5q2-5 7-4-2 5-7 4zM9 6q-4-4-1-6 4 2 1 6z"
      fill="#5f8060"
    />
    <g fill="#b84a39" stroke="#7a2a1e" strokeWidth=".5">
      <circle cx="8" cy="18" r="1.9" />
      <circle cx="6" cy="20.5" r="1.6" />
      <circle cx="41" cy="31" r="1.9" />
      <circle cx="38" cy="4" r="1.9" />
      <circle cx="40.5" cy="5.5" r="1.5" />
    </g>
    <path d="M24 32v15" stroke="#4a3220" strokeWidth="3.5" />
    <path d="m9 32 29-2 3 5-2 5-29 1 1-4z" fill="#c99a63" stroke="#4a3220" strokeWidth="1.4" />
    <path d="M14 34.5q8 1 11-.5t9 0M13 38q6-1 10 0t11-1.5" stroke="#8a6238" strokeWidth=".9" />
    <path d="M12.5 34.5h.01M36.5 36h.01" stroke="#2b2118" strokeWidth="1.8" />
  </Drawing>
);

/** Go to prison: the wand that casts the spell. */
export const SpellWand = (props: DrawingProps) => (
  <Drawing {...props}>
    <circle cx="31" cy="17" r="15" fill="#d99b38" opacity=".22" />
    <circle cx="31" cy="17" r="9" fill="#ffdf8e" opacity=".45" />
    <path d="M5 45c5-10 12-13 23-25" stroke="#4a3220" strokeWidth="5" />
    <path d="M5 45c5-10 12-13 23-25" stroke="#8f6a45" strokeWidth="2.8" />
    <path d="M8 39c5 1 4-5 8-4s3-6 7-5" stroke="#c99a63" strokeWidth="1.2" />
    <path d="M14 33q-6 0-8-5 7-1 8 5zM19 30q5 3 4 8-6-2-4-8z" fill="#5f8060" stroke="#3f6044" strokeWidth=".6" />
    <path d="m32 5 3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#ffdf8e" stroke="#b9772a" strokeWidth="1.4" />
    <path d="m32 11 1.3 4.7L38 17l-4.7 1.3L32 23l-1.3-4.7L26 17l4.7-1.3z" fill="#fffbe9" />
    <path
      d="m12 6 1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5zM41 32l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"
      fill="#b84a39"
    />
    <path d="M22 5h.01M44 7h.01M31 37h.01M5 20h.01" stroke="#d99b38" strokeWidth="2.2" />
  </Drawing>
);

/** The money: burnished gold, with an acorn cut in it between two leaves. */
export const AcornCoin = (props: DrawingProps) => (
  <Drawing {...props}>
    <circle cx="24" cy="24" r="22" fill="#8f5a1c" stroke="#4a2f10" strokeWidth="2" />
    <circle cx="24" cy="24" r="19.5" stroke="#e2b25a" strokeWidth="1.8" strokeDasharray=".1 4" />
    <circle cx="24" cy="24" r="17" fill="#c98a2e" />
    <path d="M24 7a17 17 0 0 0-14 26.6C20 30 30 20 34.5 10.5A17 17 0 0 0 24 7z" fill="#e3ae4c" />
    <path d="M10 19.5A14.8 14.8 0 0 1 26 9.3" stroke="#ffeebd" strokeWidth="2.6" />
    <path
      d="M12 32c-3-4-2-8 1-10 2 4 2 7-1 10zM36 32c3-4 2-8-1-10-2 4-2 7 1 10zM14 34q10 8 20 0"
      fill="#8a5518"
      stroke="#5e3b12"
      strokeWidth="1.2"
    />
    <path d="M15.5 21c0-5 3.5-7.5 8.5-7.5s8.5 2.5 8.5 7.5z" fill="#5e3b12" />
    <path d="M17 24h14c0 6-3.5 8.5-7 11-3.5-2.5-7-5-7-11z" fill="#8a5518" stroke="#5e3b12" strokeWidth="1.5" />
    <path d="M20.5 26q0 3 1.5 5" stroke="#f3cf83" strokeWidth="1.4" />
    <path d="M24 13.5v-3.5" stroke="#5e3b12" strokeWidth="2.8" />
  </Drawing>
);

/** The seal of the guild on a contract: red wax, with an oak leaf pressed in it. */
export const WaxSeal = () => (
  <svg className="fo-seal" viewBox="0 0 60 60" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path
      d="M29 3c6-2 9 3 14 4 6 1 5 6 9 10s6 8 4 13 1 9-4 14-8 3-13 8-9 3-14 3-9 1-13-4-8-4-9-10 1-8-1-13 2-9 5-13 3-7 9-8 8-3 13-4z"
      fill="#8f3426"
    />
    <path
      d="M29 4.5c5-2 8 2.5 13 3.5s5 5 8.5 9 5.5 7.5 3.5 12 1 8-3.5 12.5-7.5 3-12 7.5-8 2.5-13 2.5-8 1-12-3.5-7-4-8-9 1-7.5-.5-12 2-8 4.5-12 3-6.5 8-7 6.5-2.5 11.5-3.5z"
      fill="#b84a39"
    />
    <path d="M9 24c1-7 6-12 13-14" stroke="#e08a76" strokeWidth="2.2" />
    <circle cx="29.5" cy="29" r="16.5" fill="#a53f2f" stroke="#7a2a1e" strokeWidth="1.4" />
    <path d="M17 40a16.5 16.5 0 0 0 28-5" stroke="#d6705c" strokeWidth="1.4" />
    <path
      d="M29.5 16c2.5 0 3.7 2 3 4.3 2.5-.6 4.4.6 4.4 2.8s-1.5 3-2.5 3.3c2.5 0 4.4 1.3 4.4 3.5s-1.9 3.4-4.4 3.2c-1.2 2-3.1 2.7-4.9 2.7s-3.7-.7-4.9-2.7c-2.5.2-4.4-1-4.4-3.2s1.9-3.5 4.4-3.5c-1-.3-2.5-1.1-2.5-3.3s1.9-3.4 4.4-2.8c-.7-2.3.5-4.3 3-4.3z"
      fill="#c65a47"
      stroke="#7a2a1e"
      strokeWidth="1.1"
    />
    <path d="M29.5 20v21M29.5 26l3-2M29.5 26l-3-2M29.5 32l4-2M29.5 32l-4-2" stroke="#7a2a1e" strokeWidth="1.1" />
  </svg>
);

/** A small fir far away, standing on (x, y). */
const fir = (x: number, y: number, h: number) => {
  const w = h * 0.26;
  const tier = (top: number, half: number) =>
    `M${x} ${y - h * top}l${half} ${h * 0.36}q${-half} ${h * 0.07} ${-2 * half} 0z`;
  return <path key={x} d={`M${x} ${y}v-${h * 0.3}${tier(0.52, w)}${tier(0.76, w * 0.8)}${tier(1, w * 0.58)}`} />;
};

/** A tuft of leaves with a scalloped edge, as in old engravings. */
const tuft = (x: number, y: number, r: number, lobes = 9) => {
  const at = (i: number) => {
    const a = (i / lobes) * 2 * Math.PI + x;
    return `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r * 0.82).toFixed(1)}`;
  };
  const lobe = (r * 0.4).toFixed(1);
  const arcs = Array.from({ length: lobes }, (_, i) => `A${lobe} ${lobe} 0 0 1 ${at(i + 1)}`);
  return <path key={`${x} ${y}`} d={`M${at(0)}${arcs.join('')}z`} />;
};

const mushroom = (x: number, y: number, s: number, cap = '#b84a39') => (
  <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-1.2 0q.6-2 .2-4h2q-.4 2 .2 4z" fill="#f3e6c8" stroke="#8a6a48" strokeWidth=".25" />
    <path d="M-3.8-3.4C-3.8-6.5-1.7-8.2 0-8.2s3.8 1.7 3.8 4.8q-3.8 1.2-7.6 0z" fill={cap} />
    <path d="M-1.7-5.5h.01M.8-6.7h.01M2.2-4.7h.01" stroke="#fff8e6" strokeWidth="1" strokeLinecap="round" />
  </g>
);

/** A lantern hanging from (x, y), on a cord. */
const lantern = (x: number, y: number, cord: number) => (
  <g key={x} transform={`translate(${x} ${y})`}>
    <circle cy={cord + 2.5} r="7" fill="url(#fo-glow)" />
    <path d={`M0 0v${cord}`} stroke="var(--oak-vein)" strokeWidth=".35" />
    <path d={`M-1.5 ${cord}h3l-.4 4h-2.2z`} fill="#ffe09a" stroke="var(--oak-vein)" strokeWidth=".5" />
    <path
      d={`M-1.8 ${cord}h3.6L0 ${cord - 1.2}zM-1.3 ${cord + 4.1}h2.6`}
      fill="var(--oak-vein)"
      stroke="var(--oak-vein)"
      strokeWidth=".4"
    />
  </g>
);

/** A fern from (x, y), `h` tall and leaning by `lean` degrees, its leaflets shorter towards the tip. */
const frond = (x: number, y: number, h: number, lean: number) => {
  const n = 9;
  const leaflets = Array.from({ length: n }, (_, i) => {
    const at = -h * (0.18 + (0.8 * i) / n);
    const l = h * 0.27 * (1 - i / (n + 1));
    const half = (side: 1 | -1) =>
      `M0 ${at.toFixed(1)}q${(side * l * 0.4).toFixed(1)} ${(-l * 0.65).toFixed(1)} ${(side * l).toFixed(1)} ${(-l * 0.4).toFixed(1)}q${(-side * l * 0.4).toFixed(1)} ${(l * 0.6).toFixed(1)} ${(-side * l).toFixed(1)} ${(l * 0.4).toFixed(1)}z`;
    return half(1) + half(-1);
  });
  return (
    <g key={`${x} ${lean}`} transform={`translate(${x} ${y}) rotate(${lean})`}>
      <path d={`M0 0V${-h}`} strokeWidth=".6" strokeLinecap="round" />
      <path d={leaflets.join('')} stroke="none" />
    </g>
  );
};

/** Leaves of ivy on the left half, mirrored on the right: x, y, turn and size. */
const IVY = [
  [3.5, 7, 60, 1],
  [1.8, 13, 200, 0.7],
  [4.5, 17, 80, 0.9],
  [1.6, 24, 170, 0.8],
  [3.6, 29, 60, 0.7],
  [1.5, 35, 190, 0.7],
  [2.5, 41, 150, 0.8],
  [9, 4, 160, 0.9],
  [15, 2.2, 20, 0.7],
  [20, 4.2, 190, 0.9],
  [27, 2.8, 150, 0.7],
  [33, 2.4, 200, 0.8],
  [40, 2.4, 130, 0.7],
] as const;
const ivyLeaf = (x: number, y: number, turn: number, size: number) => (
  <path
    transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}
    d="M0 2C-1 1.2-2.5 1.5-2.800.5-2.200 0-2.300-.7-2.600-1.300-1.5-1.300-1-1.800 0-3.200 1-1.800 1.5-1.300 2.600-1.300 2.300-.7 2.200 0 2.800.5 2.5 1.5 1 1.200 0 2z"
  />
);

const FIREFLIES = 8;

/** Behind the decks and the dice: the old oak, a lit path among the trees and the fireflies. */
export function ForestScene() {
  return (
    <div className="br-scene" aria-hidden>
      <svg viewBox="0 0 90 90" preserveAspectRatio="xMidYMid slice" fill="none" strokeLinejoin="round">
        <radialGradient id="fo-glow">
          <stop stopColor="#f0b950" stopOpacity=".85" />
          <stop offset="1" stopColor="#f0b950" stopOpacity="0" />
        </radialGradient>
        {/* The warm light at the end of the path. */}
        <ellipse cx="73" cy="54" rx="30" ry="27" fill="url(#fo-glow)" opacity=".75" />
        <g fill="var(--oak-mist)" stroke="var(--oak-mist)" strokeWidth=".6">
          {fir(3, 63, 30)}
          {fir(11, 62, 24)}
          {fir(19, 62, 29)}
          {fir(27, 62, 20)}
          {fir(60, 61, 22)}
          {fir(66, 60, 17)}
          {fir(80, 60, 19)}
          {fir(87, 62, 30)}
        </g>
        <g fill="var(--oak-far)" stroke="var(--oak-far)" strokeWidth=".8">
          {fir(7, 67, 25)}
          {fir(15, 67, 18)}
          {fir(23, 66, 22)}
          {fir(62, 65, 18)}
          {fir(83, 65, 25)}
          {fir(89, 67, 20)}
        </g>
        <path d="M0 65q14-5 30-2t34-1 26 1v27H0z" fill="var(--oak-hill)" />
        {/* The path, winding away among the trees. */}
        <path
          d="M72.5 60.5c3 2-3 3.5-5 5.5-3 3 6 4 4 8.5C69 80 58 82 52 90h27c4-6 8-10 7-16-1-5-10-5-9-8.5 1-2 2-3.5-1.5-5z"
          fill="var(--oak-path)"
        />
        <path
          d="M70.5 66.5h3M71 70.5l5 .5M73 75h7M68 79.5l6 .5M62 85h7M74 85.5h6"
          stroke="var(--oak-vein)"
          strokeOpacity=".3"
          strokeWidth=".7"
          strokeLinecap="round"
        />
        <path d="M0 74q18-6 36-2t22 6-4 12H0zM90 79q-6 2-8 11h8z" fill="var(--oak-grass)" />
        {/* The trunk and its twined roots, the shaded side over them. */}
        <path
          d="M38 38c2 10 2 19-3 26-4 5-10 5-15 7 7 0 10-1 14-1-3 3-7 3-9 8 5-3 8-5 13-7-1 4-3 6-2 11 3-3 3-7 6-10 2 3 2 7 6 10 0-5-2-7-2-11 4 2 7 5 13 6-3-4-6-5-9-7 5 0 9 2 15 1-5-3-10-3-13-8-4-7-3-16-1-25z"
          fill="var(--oak-bark)"
        />
        <path
          d="M47 38c0 11-1 20 3 27 2 4 4 5 6 6-6 0-10-4-11-10-1-8 0-15-1-23zM42 73c1-4 0-6-1-8 4 2 4 5 3 11zM34 70c4-1 6-3 7-6 0 5-2 7-5 9z"
          fill="var(--oak-vein)"
          opacity=".45"
        />
        <path
          d="M40.5 42c1.5 9 1 17-2.5 23M43.5 42c0 6 .5 9-.3 13M46 43c-.5 7 0 13 1.5 18M39 50c1 1 1 3 .3 5M31 70c4-1 7-1 9-4M48 66c2 3 5 4 9 5"
          stroke="var(--oak-vein)"
          strokeWidth=".55"
          strokeLinecap="round"
        />
        {/* The branches. */}
        <path
          d="M40 42C35 35 28 35 20 32M48 42c4-8 12-8 20-11M44 41c0-8-2-12-3-18M46 40c1-7 5-11 9-15"
          stroke="var(--oak-bark)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* A lit hollow: somebody lives there. */}
        <circle cx="43.6" cy="59" r="7" fill="url(#fo-glow)" />
        <path d="M41.3 62v-3.5a2.3 2.9 0 0 1 4.6 0V62z" fill="#ffe09a" stroke="var(--oak-vein)" strokeWidth=".8" />
        <path d="M43.6 55.8V62M41.3 59.3h4.6" stroke="var(--oak-vein)" strokeWidth=".4" />
        {/* The crown, from the shade to the light. */}
        <g fill="var(--oak-shade)">
          {tuft(17, 32, 11)}
          {tuft(73, 31, 11)}
          {tuft(30, 26, 14)}
          {tuft(60, 25, 14)}
          {tuft(45, 18, 16, 11)}
          {tuft(45, 31, 12)}
        </g>
        <g fill="var(--oak-leaf)">
          {tuft(15, 29, 8)}
          {tuft(74, 28, 8)}
          {tuft(28, 21, 10)}
          {tuft(61, 20, 10)}
          {tuft(44, 13, 11)}
          {tuft(38, 28, 7)}
          {tuft(53, 29, 6.5)}
        </g>
        <g fill="var(--oak-light)">
          {tuft(13, 26.5, 4, 7)}
          {tuft(72, 25.5, 4, 7)}
          {tuft(25, 17.5, 5, 7)}
          {tuft(58, 16.5, 5, 7)}
          {tuft(41, 9, 5.5, 7)}
          {tuft(36, 25.5, 3, 7)}
          {tuft(51, 27, 2.8, 7)}
        </g>
        <path
          d="M20 33q2 2 4 0M31 29q2 2 4 0M44 34q2 2 4 0M57 32q2 2 4 0M66 34q2 2 4 0M33 22q2 2 4 0M47 21q2 2 4 0M66 23q2 2 4 0M20 24q2 2 4 0"
          stroke="var(--oak-vein)"
          strokeOpacity=".35"
          strokeWidth=".6"
          strokeLinecap="round"
        />
        {lantern(24, 37, 6)}
        {lantern(66, 36, 5)}
        {lantern(33, 37, 9)}
        {mushroom(27, 82, 1)}
        {mushroom(31.5, 84, 0.65)}
        {mushroom(23, 84.5, 0.6, '#c98a4b')}
        {mushroom(55, 80, 0.75)}
        {mushroom(58.5, 81.5, 0.5, '#c98a4b')}
        {mushroom(48, 86, 0.6)}
        {/* Blades of grass and flowers. */}
        <path
          d="M13 80q0-3-2-4M13 80q1-3 3-3M37 87q0-3-2-4M37 87q1-3 3-3M6 74q0-3-2-4M6 74q1-2 3-3M52 88q0-3-2-4M52 88q1-3 3-3M85 88q0-3-2-4M85 88q1-3 3-3"
          stroke="var(--oak-fern)"
          strokeWidth=".7"
          strokeLinecap="round"
        />
        <path
          d="M17 77h.01M19 87h.01M41 84h.01M9 85h.01M87 84h.01"
          stroke="#f6e3b0"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Ferns at the foot and ivy down from the corners. */}
        <g fill="var(--oak-fern)" stroke="var(--oak-fern)">
          {frond(3, 91, 24, 8)}
          {frond(5, 92, 17, 38)}
          {frond(87, 91, 24, -8)}
          {frond(85, 92, 17, -38)}
        </g>
        <g fill="var(--oak-fern)" opacity=".7">
          <path
            d="M1.5 1q3 12 .5 23t0 17M88.5 1q-3 12-.5 23t0 17M1 1.5q14 3 26 .5t13 0M89 1.5q-14 3-26 .5t-13 0"
            fill="none"
            stroke="var(--oak-fern)"
            strokeWidth=".6"
          />
          {IVY.map(([x, y, turn, size]) => (
            <g key={`${x} ${y}`}>
              {ivyLeaf(x, y, turn, size)}
              {ivyLeaf(90 - x, y, -turn, size)}
            </g>
          ))}
        </g>
      </svg>
      {Array.from({ length: FIREFLIES }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}
