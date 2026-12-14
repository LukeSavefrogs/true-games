import { MEMORY_REVEAL_MS, type MemoryTheme } from '@veroplay/shared';
import { useEffect, useState, type ComponentType, type CSSProperties, type SVGProps } from 'react';

export type MemoryDrawing = ComponentType<SVGProps<SVGSVGElement>>;

// One chunk per theme: only the pictures of the chosen theme are downloaded.
const LOADERS: Record<MemoryTheme, () => Promise<{ default: MemoryDrawing[] }>> = {
  animals: () => import('./themes/animals'),
  emoji: () => import('./themes/emoji'),
  flags: () => import('./themes/flags'),
  food: () => import('./themes/food'),
  sport: () => import('./themes/sport'),
  monuments: () => import('./themes/monuments'),
};
const loaded = new Map<MemoryTheme, MemoryDrawing[]>();

/** Pictures of a theme, null while they are loading. */
export function useMemoryTheme(theme: MemoryTheme): MemoryDrawing[] | null {
  const [drawings, setDrawings] = useState(() => loaded.get(theme) ?? null);
  useEffect(() => {
    if (loaded.has(theme)) {
      setDrawings(loaded.get(theme)!);
      return;
    }
    let live = true;
    setDrawings(null);
    LOADERS[theme]().then((m) => {
      loaded.set(theme, m.default);
      if (live) setDrawings(m.default);
    });
    return () => {
      live = false;
    };
  }, [theme]);
  return drawings;
}

/**
 * True while the two cards of the last attempt are shown: `attempts`
 * changes with every attempt. Joining a game halfway shows nothing.
 */
export function useReveal(attempts: number, hasLast: boolean): boolean {
  const [shown, setShown] = useState(attempts);
  useEffect(() => {
    if (!hasLast) {
      setShown(attempts);
      return;
    }
    const timer = setTimeout(() => setShown(attempts), MEMORY_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [attempts, hasLast]);
  return hasLast && shown !== attempts;
}

export const seatColor = (seat: number) => (seat === 0 ? 'var(--mem-0)' : seat === 1 ? 'var(--mem-1)' : 'transparent');

/** Player colour, as a small card. */
export function SeatIcon({ seat, size = 16 }: { seat: number; size?: number }) {
  return <i className={`mem-icon mem-s${seat}`} style={{ width: size * 0.78, height: size }} aria-hidden />;
}

interface CardProps {
  /** Picture number, null when it can't be seen. */
  picture: number | null;
  drawings: MemoryDrawing[] | null;
  up: boolean;
  /** Seat of who found it (shown faded), null while on the table. */
  taken?: number | null;
  /** Alternates the colour of the backs, as in a real deck. */
  tint?: number;
  style?: CSSProperties;
}

/** A card that turns over: back with a pattern, face with the picture. */
export function MemoryFace({ picture, drawings, up, taken = null, tint = 0, style }: CardProps) {
  const Drawing = picture !== null ? drawings?.[picture] : undefined;
  return (
    <span
      className={`mem-card ${up ? 'up' : ''} ${taken !== null ? `taken mem-s${taken}` : ''}`}
      style={{ ...style, ['--owner' as string]: taken !== null ? seatColor(taken) : undefined }}
    >
      <span className="mem-inner">
        <span className={`mem-back mem-back-${tint}`} />
        <span className="mem-face">{Drawing ? <Drawing /> : picture !== null && <b>{picture + 1}</b>}</span>
      </span>
    </span>
  );
}
