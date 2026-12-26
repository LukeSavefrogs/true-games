import type { ComponentProps, ReactNode } from 'react';
import type { GameIcon } from './themeIcon';

/*
 * The coloured drawings of the forest: the middle of the board, its corners and
 * the coin. The colours with a name are in boardrent.css, for the dark theme too.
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
    <circle cx="24" cy="26" r="13" fill="#d99b38" opacity=".28" />
    <path d="M9 45C6 28 8 8 24 7s18 21 15 38" stroke="#6b4a2f" strokeWidth="4" />
    <path d="M12 45C6 32 14 12 24 9s21 12 12 36" stroke="#8f6a45" strokeWidth="1.8" />
    <path
      d="M8 32q-6-1-6-6 6 0 6 6zM8 22q-5-3-4-8 6 2 4 8zM14 12q-3-5 0-9 5 4 0 9zM24 7q-1-5 4-7 2 5-4 7zM35 13q0-6 6-7 1 6-6 7zM40 24q3-5 8-4-2 6-8 4zM40 34q2-4 7-3-2 5-7 3z"
      fill="#5f8060"
    />
    <path d="M24 9v7M21 19a3 3 0 0 1 6 0" stroke="#2b2118" strokeWidth="1.4" />
    <path d="M19 19h10l-1 13h-8z" fill="#ffdf8e" stroke="#2b2118" strokeWidth="1.6" />
    <path d="M24 22c2.5 3 3 4 3 5.5a3 3 0 0 1-6 0c0-1.5 1-2.5 3-5.5z" fill="#d97a26" />
    <path d="M5 45h38" stroke="#5f8060" strokeWidth="2.5" />
  </Drawing>
);

/** The free parking: a small glade with logs and wild flowers. */
export const Glade = (props: DrawingProps) => (
  <Drawing {...props}>
    <ellipse cx="24" cy="37" rx="22" ry="8" fill="#5f8060" opacity=".55" />
    <path d="M10 23h24v10H10z" fill="#8f6a45" stroke="#4a3220" strokeWidth="1.5" />
    <path d="M14 26h9M19 30h11" stroke="#4a3220" strokeWidth="1.2" />
    <ellipse cx="34" cy="28" rx="4" ry="5" fill="#e3c08c" stroke="#4a3220" strokeWidth="1.5" />
    <ellipse cx="34" cy="28" rx="1.5" ry="2.2" stroke="#8f6a45" />
    <path d="M12 23q4-5 9-3 4-2 5 3z" fill="#5f8060" />
    <path d="M7 42V31M16 44v-7M29 44v-8M41 42V30" stroke="#3f6044" strokeWidth="1.6" />
    <g fill="#b84a39">
      <circle cx="7" cy="29" r="3.2" />
      <circle cx="29" cy="35" r="3" />
    </g>
    <g fill="#fff8e6" stroke="#b9a271" strokeWidth=".6">
      <circle cx="16" cy="36" r="3" />
      <circle cx="41" cy="28" r="3.4" />
    </g>
    <g fill="#d99b38">
      <circle cx="7" cy="29" r="1.2" />
      <circle cx="29" cy="35" r="1.1" />
      <circle cx="16" cy="36" r="1.2" />
      <circle cx="41" cy="28" r="1.3" />
    </g>
  </Drawing>
);

/** The prison: a cobweb among the brambles, with a wooden sign. */
export const BrambleWeb = (props: DrawingProps) => (
  <Drawing {...props}>
    <g stroke="var(--br-thread)" strokeWidth="1.1">
      <path d="M24 5v28M10 10l28 20M38 10 10 30M6 20h36" />
      <path d="M24 13q4 1 7 2 1 3 2 5-1 3-3 5-3 1-6 3-3-2-6-3-2-2-3-5 1-2 2-5 3-1 7-2z" />
      <path d="M24 7q6 2 11 4 2 5 4 9-2 5-5 8-5 2-10 4-5-2-10-4-3-3-5-8 2-4 4-9 5-2 11-4z" />
    </g>
    <g stroke="#6b4a2f" strokeWidth="2.6">
      <path d="M4 45C-1 30 8 24 4 4M44 45c5-15-4-21 0-41M4 6c12-6 28 4 40-1" />
    </g>
    <path
      d="m3 36-3-2M5 26l4-2M6 15l-4-2M45 36l3-2M43 26l-4-2M42 15l4-2M15 4l1-4M31 4l-1 4"
      stroke="#6b4a2f"
      strokeWidth="1.5"
    />
    <g fill="#b84a39">
      <circle cx="8" cy="19" r="2" />
      <circle cx="40" cy="31" r="2" />
      <circle cx="37" cy="6" r="2" />
    </g>
    <path d="M24 34v13" stroke="#4a3220" strokeWidth="3" />
    <path d="m11 32 26-2 1 10-27 1z" fill="#c99a63" stroke="#4a3220" strokeWidth="1.5" />
    <path d="M16 35.5l15-1M17 38h12" stroke="#4a3220" strokeWidth="1.3" />
  </Drawing>
);

/** Go to prison: the wand that casts the spell. */
export const SpellWand = (props: DrawingProps) => (
  <Drawing {...props}>
    <circle cx="31" cy="17" r="14" fill="#d99b38" opacity=".28" />
    <path d="M5 45c5-10 12-13 23-25" stroke="#6b4a2f" strokeWidth="4" />
    <path d="M14 33q-6 0-8-5 7-1 8 5zM19 30q5 3 4 8-6-2-4-8z" fill="#5f8060" />
    <path d="m32 5 3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#ffdf8e" stroke="#b9772a" strokeWidth="1.4" />
    <path
      d="m12 6 1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5zM41 32l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"
      fill="#b84a39"
    />
  </Drawing>
);

/** The money: burnished gold, with an acorn cut in it. */
export const AcornCoin = (props: DrawingProps) => (
  <Drawing {...props}>
    <circle cx="24" cy="24" r="22" fill="#a8691f" stroke="#5e3b12" strokeWidth="2.5" />
    <circle cx="24" cy="24" r="17" fill="#d99b38" />
    <path d="M9.5 20A15.5 15.5 0 0 1 27 8.8" stroke="#ffe9b0" strokeWidth="3" />
    <path d="M14 22c0-5 4-8 10-8s10 3 10 8z" fill="#5e3b12" />
    <path d="M16 25h16c0 6-4 9-8 12-4-3-8-6-8-12z" fill="#8a5518" stroke="#5e3b12" strokeWidth="1.5" />
    <path d="M24 14v-4" stroke="#5e3b12" strokeWidth="3" />
  </Drawing>
);

/** A small tree far away, standing on (x, y). */
const farTree = (x: number, y: number, h: number) => (
  <path
    key={x}
    d={`M${x} ${y}v-${h * 0.3}M${x - h * 0.28} ${y - h * 0.25}l${h * 0.28} -${h * 0.75} ${h * 0.28} ${h * 0.75}z`}
  />
);

const mushroom = (x: number, y: number, s: number) => (
  <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-1 0q.5-2 0-4h2q-.5 2 0 4z" fill="#f3e6c8" />
    <path d="M-3.5-3.5C-3.5-6.5-1.5-8 0-8s3.5 1.5 3.5 4.5z" fill="#b84a39" />
    <path d="M-1.5-5.5h.01M1-6.5h.01M2-4.5h.01" stroke="#fff8e6" strokeWidth=".9" strokeLinecap="round" />
  </g>
);

const FIREFLIES = 8;

/** Behind the decks and the dice: the old oak, a lit path among the trees and the fireflies. */
export function ForestScene() {
  return (
    <div className="br-scene" aria-hidden>
      <svg viewBox="0 0 90 90" preserveAspectRatio="xMidYMid slice" fill="none">
        <radialGradient id="br-path-light">
          <stop stopColor="#e9b04c" stopOpacity=".75" />
          <stop offset="1" stopColor="#e9b04c" stopOpacity="0" />
        </radialGradient>
        <g fill="var(--oak-far)" stroke="var(--oak-far)" strokeWidth=".8">
          {farTree(6, 66, 22)}
          {farTree(14, 67, 16)}
          {farTree(22, 66, 20)}
          {farTree(63, 65, 16)}
          {farTree(69, 65, 21)}
          {farTree(79, 65, 24)}
          {farTree(86, 67, 18)}
        </g>
        <path d="M0 67q22-5 45-1t45-1v25H0z" fill="var(--oak-grass)" />
        {/* The path, lit by the light among the trees. */}
        <ellipse cx="74" cy="62" rx="16" ry="17" fill="url(#br-path-light)" />
        <path d="M73.5 64c4 4-9 6-6 11 2 4 0 9-9 15h24c5-7 2-12-3-16-4-3 2-6-4-10z" fill="var(--oak-path)" />
        {/* Trunk and twined roots. */}
        <path
          d="M39 40c1 12 1 20-4 27-4 5-11 5-16 9 8-1 12-3 17-4-2 3-5 5-6 9 5-3 7-7 11-8 0 3-1 6 1 10 2-4 1-7 3-10 3 2 5 6 10 8-1-4-4-6-5-9 5 1 9 4 16 3-5-3-11-3-14-8-4-7-4-15-2-27z"
          fill="var(--oak-bark)"
        />
        <path
          d="M42 45c1 9 1 17-2 23M47 44c-1 9 0 17 3 24M44.5 50v16M34 70c5-2 9 1 13 0s6-2 9 1"
          stroke="var(--oak-vein)"
          strokeWidth=".7"
        />
        <ellipse cx="45" cy="56" rx="1.8" ry="2.8" fill="var(--oak-vein)" />
        <path
          d="M41 44C36 36 28 36 22 33M48 44c4-9 12-9 19-12M44 42c0-8-2-12-3-18"
          stroke="var(--oak-bark)"
          strokeWidth="3"
        />
        {/* The crown, from the shade to the light. */}
        <g fill="var(--oak-shade)">
          <circle cx="22" cy="32" r="12" />
          <circle cx="68" cy="31" r="12" />
          <circle cx="34" cy="22" r="14" />
          <circle cx="56" cy="21" r="14" />
          <circle cx="45" cy="31" r="13" />
        </g>
        <g fill="var(--oak-leaf)">
          <circle cx="20" cy="29" r="8.5" />
          <circle cx="69" cy="28" r="8.5" />
          <circle cx="32" cy="18" r="10" />
          <circle cx="57" cy="17" r="10" />
          <circle cx="44" cy="25" r="10" />
        </g>
        <path
          d="M15 27q3-4 7-2M27 15q4-4 8-1M39 23q4-4 8-1M53 14q4-4 8-1M65 27q3-4 7-2M31 31q3-3 6-1M52 30q3-3 6-1"
          stroke="var(--oak-light)"
          strokeWidth="1"
          strokeLinecap="round"
        />
        {mushroom(27, 79, 0.9)}
        {mushroom(31, 81, 0.6)}
        {mushroom(57, 80, 0.8)}
        {mushroom(22, 82, 0.6)}
        {/* Ferns at the edges. */}
        <g stroke="var(--oak-fern)" strokeWidth=".8" strokeLinecap="round">
          <path d="M1 89C2 78 5 71 12 65M2 83l-2-4M2 83l6-1M4 77l-3-5M4 77l6-1M7 71l-2-5M7 71l6-1" />
          <path d="M89 89c-1-11-4-18-11-24M88 83l2-4M88 83l-6-1M86 77l3-5M86 77l-6-1M83 71l2-5M83 71l-6-1" />
          <path d="M1 1c1 11 4 18 11 24M2 7l-2 4M2 7l6 1M4 13l-3 5M4 13l6 1M7 19l-2 5M7 19l6 1" />
          <path d="M89 1c-1 11-4 18-11 24M88 7l2 4M88 7l-6 1M86 13l3 5M86 13l-6 1M83 19l2 5M83 19l-6 1" />
        </g>
      </svg>
      {Array.from({ length: FIREFLIES }, (_, i) => (
        <i key={i} />
      ))}
    </div>
  );
}
