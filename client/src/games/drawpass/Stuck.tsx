import type { CSSProperties, ReactNode } from 'react';

/** From 0 to 1, always the same for a `seed`: nothing moves when the page is drawn again. */
function random(seed: number, n: number) {
  const x = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const TAPES = ['top', 'corners', 'sides'] as const;

/** A sheet stuck on the page of an album with some tape, by hand: a bit crooked, each in its own way. */
export function Stuck({ seed, children }: { seed: number; children: ReactNode }) {
  const between = (n: number, min: number, max: number) => min + (max - min) * random(seed, n);
  const side = random(seed, 1) < 0.5 ? -1 : 1;
  const style = {
    '--tilt': `${side * between(2, 0.8, 3.2)}deg`,
    '--dx': `${between(3, -4, 4)}px`,
    '--dy': `${between(4, -4, 4)}px`,
    '--tape-a': `${between(5, -9, 9)}deg`,
    '--tape-b': `${between(6, -9, 9)}deg`,
    '--tape-x': `${between(7, 34, 58)}%`,
  } as CSSProperties;
  return (
    <span className={`dp-stuck tape-${TAPES[Math.floor(random(seed, 8) * TAPES.length)]}`} style={style}>
      {children}
    </span>
  );
}
