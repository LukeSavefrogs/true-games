import { msg, ph, t } from '@lingui/core/macro';
import { HANGMAN_MAX_MISSES } from '@veroplay/shared';
import { useId } from 'react';

/** Gallows, always visible: base, pole, beam with its brace, rope. */
const GALLOWS = ['M8 132 H84', 'M28 132 V10', 'M24 10 H88', 'M28 32 L50 10', 'M84 10 V26'];

/** The figure, one part per mistake, in this order. */
export const HANGMAN_PARTS = [
  msg`Testa`,
  msg`Corpo`,
  msg`Braccio destro`,
  msg`Braccio sinistro`,
  msg`Gamba destra`,
  msg`Gamba sinistra`,
];
const FIGURE = [
  'M84 26 a10 10 0 1 1 -0.01 0', // head
  'M84 46 V86', // body
  'M84 56 L101 73', // right arm
  'M84 56 L67 73', // left arm
  'M84 86 L99 112', // right leg
  'M84 86 L69 112', // left leg
];

interface Props {
  misses: number;
  /** Shows the parts as they appear, with a pencil stroke animation. */
  animate?: boolean;
  className?: string;
  label?: string;
}

/** Pencil-style hangman: the gallows, plus one part of the figure per mistake. */
export function HangmanDrawing({ misses, animate = true, className = '', label }: Props) {
  const filter = `hm-pencil-${useId().replace(/:/g, '')}`;
  const parts = FIGURE.slice(0, Math.min(misses, HANGMAN_MAX_MISSES));
  const lost = misses >= HANGMAN_MAX_MISSES;
  return (
    <svg
      viewBox="0 0 110 140"
      className={`hm-drawing ${lost ? 'lost' : ''} ${className}`}
      role="img"
      aria-label={
        label ??
        t`Errori: ${ph({ misses: Math.min(misses, HANGMAN_MAX_MISSES) })} su ${ph({ max: HANGMAN_MAX_MISSES })}`
      }
    >
      <defs>
        {/* Slightly wobbly lines, like a pencil on paper. */}
        <filter id={filter}>
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="2.2" />
        </filter>
      </defs>
      <g filter={`url(#${filter})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {GALLOWS.map((d, i) => (
          <path key={i} d={d} className="hm-gallows" />
        ))}
        {parts.map((d, i) => (
          <path key={i} d={d} pathLength={1} className={`hm-part ${animate ? 'draw' : ''}`} />
        ))}
        {lost && (
          <g className="hm-eyes">
            <path d="M78 31 l4 4 M82 31 l-4 4 M86 31 l4 4 M90 31 l-4 4" />
          </g>
        )}
      </g>
    </svg>
  );
}
