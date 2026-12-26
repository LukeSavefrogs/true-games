import type { CSSProperties } from 'react';
import type { GameIcon } from './themeIcon';

/*
 * The coloured pictures of Japan, in the flat way of the old prints. The
 * colours are in boardrent.css, where they change by night.
 */

/** Where each petal falls from (% of the width), its size, its time and its start (s). */
const PETALS = [
  [6, 1.5, 19, 0],
  [19, 1.1, 24, -9],
  [31, 1.7, 21, -15],
  [45, 1.2, 26, -4],
  [58, 1.5, 20, -12],
  [70, 1.1, 25, -20],
  [82, 1.6, 22, -7],
  [93, 1.2, 27, -17],
] as const;

/** Behind the decks and the dice: Mount Fuji at sunset, a torii and petals falling slowly. */
export function FujiScene() {
  return (
    <div className="jp-scene" aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice">
        <circle className="jp-sun" cx="69" cy="37" r="11" />
        <path className="jp-far" d="M0 71q14-9 27-3t27-1 25-3 21 2v14H0z" />
        <path className="jp-fuji" d="M3 80C22 71 35 54 42 38q8-3 16 0c7 16 20 33 39 42v4H3z" />
        <path
          className="jp-snow"
          d="M42 38q8-3 16 0c2 4.5 4.5 9 7.5 13.500l-4-2-2.5 5-4-5.5-4.5 7-4-7-4.5 5.5-2.5-5-5 2C37.5 47 40 42.5 42 38z"
        />
        <g className="jp-cloud">
          <path d="M-2 50h21a2 2 0 0 1 0 4h-7a2 2 0 0 0 0 4h16a2 2 0 0 1 0 4H-2z" />
          <path d="M102 55H83a2 2 0 0 0 0 4h6a2 2 0 0 1 0 4H72a2 2 0 0 0 0 4h30z" />
        </g>
        <path className="jp-ground" d="M0 80q25-5 50-1t50-1v22H0z" />
        <path
          className="jp-wave"
          d="M0 87q6-4 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0M-6 93q6-4 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0"
        />
        <g className="jp-torii">
          <path d="M10 66.500q11 3 22 0l.6 2.800q-11.6 2.4-23.2 0z" />
          <path d="M12 72.500h18v1.900H12zM20 69.500h2v3.500h-2zM14 69.500h2.300L15.8 88h-2.600zM25.7 69.500H28L28.8 88h-2.600z" />
        </g>
      </svg>
      {PETALS.map(([left, size, time, start]) => (
        <span
          key={left}
          className="jp-petal"
          style={
            {
              left: `${left}%`,
              '--size': `${size}cqw`,
              animationDuration: `${time}s`,
              animationDelay: `${start}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** The bullet train leaving the station. */
export const StationScene: GameIcon = ({ className = '' }) => (
  <svg className={`jp-picture ${className}`} viewBox="0 0 48 32" aria-hidden>
    <path className="jp-gold" d="M0 27h48v1.800H0z" />
    <path className="jp-body" d="M0 8h23c10 0 19 6 23 13 1 2.5-.5 4.5-3 4.500H0z" />
    <path className="jp-red" d="M0 19.500h45.200q1.2 2 .8 3.500H0z" />
    <path className="jp-indigo" d="M3 12h5v4H3zM11 12h5v4h-5zM19 12h5v4h-5zM28 11.500c4 .8 7.5 2.6 10 4.500H28z" />
  </svg>
);

/** Stones on raked sand, and the rake. */
export const ZenScene: GameIcon = ({ className = '' }) => (
  <svg className={`jp-picture ${className}`} viewBox="0 0 48 32" aria-hidden>
    <rect className="jp-sand" x="1" y="3" width="46" height="26" rx="3" />
    <path
      className="jp-rake-lines"
      d="M3 25.500h42M3 22.500h8q8 2 18 0h16M5 17q0-9 12-9t12 9M8 17q0-6 9-6t9 6M31 8h14M31 12h14"
    />
    <path className="jp-stone" d="M10 20c0-5 3-7 6.5-7s7 3 7 7z" />
    <path className="jp-moss" d="M21 20.500c0-3 2-4.5 4-4.500s4.5 1.5 4.5 4.500z" />
    <path className="jp-wood" d="m43.5 4 1.4 1-8.5 12 2.6 1.9-.9 1.2-7.2-5.2.9-1.2 3.2 2.300z" />
  </svg>
);

/** The sign of a stop of the metro. */
export const MetroScene: GameIcon = ({ className = '' }) => (
  <svg className={`jp-picture ${className}`} viewBox="0 0 48 32" aria-hidden>
    <path className="jp-indigo" d="M9 25h2.500v7H9zM36.5 25H39v7h-2.500z" />
    <rect className="jp-indigo" x="1" y="1" width="46" height="25" rx="3" />
    <rect className="jp-body" x="3" y="3" width="42" height="21" rx="1.5" />
    <path className="jp-red" d="M3 16.500h42v4H3z" />
    <circle className="jp-body" cx="24" cy="12.5" r="8" />
    <circle className="jp-ring" cx="24" cy="12.5" r="6.5" />
    <path className="jp-mark" d="M21.7 11a2.4 2.4 0 1 1 3.4 2.200c-.8.4-1.1.8-1.1 1.600M24 16.700v.01" />
    <path className="jp-indigo" d="M6 8h7v1.800H6zM35 8h7v1.800h-7z" />
  </svg>
);
