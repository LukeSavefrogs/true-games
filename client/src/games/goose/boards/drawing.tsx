import type { ReactNode, SVGProps } from 'react';

/*
 * What the drawings of the boards have in common. They use `currentColor` as
 * ink, so each board chooses its own (`--gb-ink` in boards.css).
 */

export type DrawingProps = SVGProps<SVGSVGElement>;

/** A drawing on a 32×32 grid, sized by its props. */
export function Drawing({ children, ...props }: DrawingProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

/** The goose of the boards; its children are what it wears. */
export const DressedGoose = ({ children, ...props }: DrawingProps & { children?: ReactNode }) => (
  <Drawing {...props}>
    <path d="M13.5 24l-1 5M18 24l1 5M10.5 29.2H14M17.5 29.2H21" stroke="#e08a2a" strokeWidth="1.5" />
    <path
      d="M5 17L1.8 12.6l5 1.4C8.5 12 12 11.8 15 13c3.5 1.3 6 1.8 7 .8 0-3-.6-6 1-8.2 1.4-1.7 4.2-1.3 4.6 1l-1.4.8c-1 2.2-.4 5.2-.8 9C24.6 22 19.5 25 13.5 24.6 8.3 24.2 5 21.3 5 17z"
      fill="#fff"
    />
    <path d="M8.8 17.2c3.2-2 8.2-1 10.4 1.8-3.8 2-8 1.2-10.4-1.8z" fill="#dfe5e8" strokeWidth=".7" />
    <path d="M27.3 5.9l3.7 1.2-3.9 1.2z" fill="#f29a2e" />
    <circle cx="25.5" cy="6.6" r=".8" fill="currentColor" stroke="none" />
    {children}
  </Drawing>
);

/** A palm, standing on (x, y). */
export const Palm = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" strokeLinecap="round">
    <path d="M0 0c0-6 1-10 3-14" stroke="#8a5a32" strokeWidth="2" />
    <path
      d="M3-14c-4-3-8-1-9 3M3-14c-4 0-6 3-6 6M3-14c3-4 8-3 9 1M3-14c4 0 6 3 5 6"
      stroke="#2f8a57"
      strokeWidth="2.2"
    />
  </g>
);

/** Small waves, each starting from a point. */
export const Waves = ({ at, stroke }: { at: readonly (readonly [number, number])[]; stroke: string }) => (
  <path
    d={at.map(([x, y]) => `M${x} ${y}q3-3 6 0t6 0`).join('')}
    fill="none"
    stroke={stroke}
    strokeWidth="1.3"
    strokeLinecap="round"
  />
);

/** Stars of the night sky: x, y, radius. */
export const Stars = ({ at }: { at: readonly (readonly [number, number, number])[] }) => (
  <g fill="#fff">
    {at.map(([x, y, r]) => (
      <circle key={`${x},${y}`} cx={x} cy={y} r={r} />
    ))}
  </g>
);
