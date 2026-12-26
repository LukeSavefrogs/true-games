import { useId, type CSSProperties } from 'react';
import type { GameIcon } from './themeIcon';

/*
 * The coloured pictures of Italy, in the flat way of the old travel prints.
 * The colours are in boardrent.css, where they change by night.
 */

/** Where each speck floats from (% of the width and height), its size, its time and its start (s). */
const SPECKS = [
  [8, 62, 1.6, 26, 0, 'leaf'],
  [21, 78, 0.8, 21, -8, 'dust'],
  [34, 58, 0.6, 24, -15, 'dust'],
  [47, 84, 1.4, 29, -5, 'leaf'],
  [59, 66, 0.8, 22, -18, 'dust'],
  [71, 80, 1.5, 27, -12, 'leaf'],
  [83, 60, 0.7, 23, -3, 'dust'],
  [92, 76, 0.9, 25, -20, 'dust'],
] as const;

/** A cypress standing at a point, this tall. */
const cypress = (x: number, y: number, h: number) => {
  const w = h * 0.13;
  return `M${x} ${y - h}q${w * 1.7} ${h * 0.55} ${w * 0.5} ${h * 0.93}v${h * 0.07}h${-w}v${-h * 0.07}q${-w * 1.2} ${-h * 0.38} ${w * 0.5} ${-h * 0.93}z`;
};

const CYPRESSES = [
  [66, 76, 13],
  [70, 77.5, 16],
  [74.5, 78.5, 14],
  [79, 79.5, 18],
  [84, 80, 15],
  [36.5, 66, 8],
  [62.5, 67, 8],
  [32, 69, 9],
] as const;

/** Behind the decks and the dice: hills at sunset with a village, cypresses and an old arch. */
export function HillsScene() {
  return (
    <div className="it-scene" aria-hidden>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice">
        <circle className="it-halo" cx="68" cy="47" r="15" />
        <circle className="it-sun" cx="68" cy="47" r="9" />
        <g className="it-cloud">
          <path d="M26 38q2-4 6-3 2-4 7-3 4-2 6 2 5-1 6 4z" />
          <path d="M77 43q2-3 5-2 3-4 8-2 5-1 6 4z" />
        </g>
        <path className="it-far" d="M0 62q12-9 24-5t26-3 25 3 25-5v30H0z" />
        <path className="it-hill" d="M0 76q16-6 27-9 9-7 14-7h17q6 0 13 7 14 6 29 6v27H0z" />
        <g className="it-stone">
          <path d="M37 61v-7h5v-3h5V40h5v10h4v4h5v7z" />
        </g>
        <path className="it-shade" d="M50 40h2v21h-2zM40.500 54H42v7h-1.500zM54.500 50H56v11h-1.500z" />
        <path
          className="it-roof"
          d="m36.300 54.500 3.200-2.500 3.200 2.500zM41.300 51.500l3-2.500 3 2.500zM46.200 40.500l3.300-4 3.300 4zM51.500 50.500l2.500-2.300 2.700 2.300zM55.300 54.500l3.200-2.500 3.200 2.500z"
        />
        <path
          className="it-light"
          d="M48.300 43h1v2h-1zM38.500 56.500h1.200v1.600h-1.200zM43.600 53.500h1.200v1.600h-1.200zM47.800 56h1.200v1.600h-1.200zM52.700 53h1.200v1.600h-1.200zM57.800 56.500H59v1.600h-1.200z"
        />
        <path className="it-field" d="M0 82q28-9 52-3t48-3v24H0z" />
        <path
          className="it-rows"
          d="M30 81q12 6 16 19M40 78.500q12 7 16 21.500M52 79q12 7 16 21M64 80q12 7 17 20M77 80q9 6 15 20"
        />
        <path className="it-cypress" d={CYPRESSES.map(([x, y, h]) => cypress(x, y, h)).join('')} />
        <g className="it-arch">
          <path d="M3 95V58h27v37h-7V74a6.500 6.500 0 0 0-13 0v21z" />
          <path className="it-arch-top" d="M1.500 54.500h22l2 1.500h6v2.500h-30zM2 95h9v2.500H2zM22 95h9v2.500h-9z" />
          <path
            className="it-joints"
            d="M3 64h7M23 64h7M3 71h6.500M23.500 71H30M3 79h7M23 79h7M3 87h7M23 87h7M16.500 63v4.500M9 66l3 3M24 66l-3 3"
          />
        </g>
      </svg>
      {SPECKS.map(([left, top, size, time, start, kind]) => (
        <span
          key={left}
          className={`it-speck ${kind}`}
          style={
            {
              left: `${left}%`,
              top: `${top}%`,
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

/** The stone fountain of the square. */
export const FountainScene: GameIcon = ({ className = '' }) => (
  <svg className={`it-picture ${className}`} viewBox="0 0 48 32" aria-hidden>
    <path
      className="it-p-water"
      d="M24 3c-7-3-12 3-11 10h1.800C14.500 8 18 5 23 7v6h2V7c5-2 8.500 1 8.200 6H35C36 6 31 0 24 3z"
    />
    <path className="it-p-stone" d="M12 13h24c0 4-5 5-10 5.500V23h-4v-4.500C17 18 12 17 12 13z" />
    <path className="it-p-water" d="M5 21h38v3H5z" />
    <path className="it-p-stone" d="M3 23h42v2.500h-2L41 30H7l-2-4.500H3z" />
    <path className="it-p-terracotta" d="M4 30h40v2H4z" />
    <path className="it-p-shade" d="M26 18.500V23h-1.500v-4.400zM41 30h-4l1.500-4.500H43z" />
  </svg>
);

/** A bar table with two glasses and an olive twig. */
export const AperitivoScene: GameIcon = ({ className = '' }) => (
  <svg className={`it-picture ${className}`} viewBox="0 0 48 32" aria-hidden>
    <path
      className="it-p-glass"
      d="M10 4h11l-1 7c-.4 3-2 4-3.500 4.300V20h2.500v1.500h-7V20h2.500v-4.700C13 15 11.400 14 11 11z"
    />
    <path className="it-p-spritz" d="M10.500 7.500h10l-.6 3.500c-.4 2.400-2 3-4.400 3s-4-.6-4.400-3z" />
    <path
      className="it-p-glass"
      d="M26 4h11l-1 7c-.4 3-2 4-3.500 4.300V20H35v1.500h-7V20h2.500v-4.700C29 15 27.400 14 27 11z"
    />
    <path className="it-p-spritz" d="M26.500 7.500h10l-.6 3.500c-.4 2.400-2 3-4.400 3s-4-.6-4.400-3z" />
    <circle className="it-p-lemon" cx="21" cy="5" r="3" />
    <circle className="it-p-lemon" cx="37" cy="5" r="3" />
    <path className="it-p-terracotta" d="M4 21.500h40V25H4zM22 25h4v7h-4z" />
    <path className="it-p-twig" d="M38 20.500q4-3 7-9" />
    <path
      className="it-p-olive"
      d="M40 18.500q-3-1-3.500-4 3.500.5 3.500 4zM42.500 15.500q-3-1.500-2.700-4.500 3 1 2.700 4.500zM41 18.500q3 1.200 5.500-.8-2.500-2-5.500.8zM43.500 14.500q2.500.8 4.300-1.200-2.500-1.500-4.300 1.200z"
    />
  </svg>
);

/** A red light, with a scooter and an old car in the queue. */
export const TrafficScene: GameIcon = ({ className = '' }) => (
  <svg className={`it-picture ${className}`} viewBox="0 0 48 32" aria-hidden>
    <path className="it-p-dark" d="M0 28.500h48V31H0z" />
    <path className="it-p-dark" d="M41.500 16h2v13h-2z" />
    <rect className="it-p-dark" x="38" y="1" width="9" height="18" rx="2.500" />
    <circle className="it-p-red" cx="42.500" cy="5" r="2.500" />
    <circle className="it-p-off" cx="42.500" cy="10" r="2" />
    <circle className="it-p-off" cx="42.500" cy="15" r="2" />
    <path
      className="it-p-olive"
      d="M1 26v-5c0-1.500 1-2.500 3-2.700C5 14 7 12.500 10.500 12.500S16 14 17.500 18.300c2.500.2 3.500 1.200 3.500 3V26z"
    />
    <path
      className="it-p-glass"
      d="M5.800 18c.6-2.500 1.700-3.700 4-3.800V18zM11.200 14.200c2 .1 3.200 1.300 4.200 3.800h-4.200z"
    />
    <path
      className="it-p-terracotta"
      d="M23 25c0-4 1.500-5.500 4-5.500h3c1 0 1 3.500 2 4h1.500l-1.300-9H30V13h3.700l1.600 11.500-1.300 2H23zM23.500 17.500h7V19h-7z"
    />
    <g className="it-p-wheel">
      <circle cx="5.500" cy="26" r="2.500" />
      <circle cx="16.500" cy="26" r="2.500" />
      <circle cx="26" cy="26" r="2.500" />
      <circle cx="35" cy="26" r="2.500" />
    </g>
  </svg>
);

/** The round stamp of the town hall on a contract, with the city if the name says it: "Piazza Castello (Turin)". */
export function TownStamp({ name }: { name: string }) {
  const id = useId();
  const city = /\((.+)\)/.exec(name)?.[1] ?? name;
  // A short name goes around twice.
  const text = `${city} ✦ `.repeat(city.length < 13 ? 2 : 1);
  return (
    <svg className="it-stamp" viewBox="0 0 100 100" aria-hidden>
      <path id={id} d="M50 86a36 36 0 1 1 .1 0" fill="none" />
      <circle cx="50" cy="50" r="48" />
      <circle cx="50" cy="50" r="30" />
      <text>
        <textPath href={`#${id}`} textLength="222">
          {text}
        </textPath>
      </text>
      <path d="M34 62h32M37 62V46M45 62V46M55 62V46M63 62V46M33 45h34L50 34z" />
    </svg>
  );
}
