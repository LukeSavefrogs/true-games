import { cardRank, cardSuit, type Card, type Suit } from '@veroplay/shared';
import type { CSSProperties } from 'react';

const RANK_NAMES: Record<number, string> = { 1: 'Asso', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
const RANK_LABELS: Record<number, string> = { 8: 'F', 9: 'C', 10: 'R' };

/** "7 di coppe", "Re di spade"… */
export const cardName = (c: Card) => `${RANK_NAMES[cardRank(c)] ?? cardRank(c)} di ${cardSuit(c)}`;

/** Simbolo del seme, disegnato in un quadrato da -10 a 10. */
function SuitShape({ suit }: { suit: Suit }) {
  switch (suit) {
    case 'denari':
      return (
        <g className="rm-suit denari">
          <circle r="9" />
          <circle r="5.6" className="rm-suit-line" />
          <circle r="2.2" className="rm-suit-dot" />
        </g>
      );
    case 'coppe':
      return (
        <g className="rm-suit coppe">
          <path d="M-8,-8.5 H8 Q8.5,2.5 0,3.5 Q-8.5,2.5 -8,-8.5 Z" />
          <rect x="-1.4" y="3" width="2.8" height="4.5" />
          <ellipse cy="8.3" rx="6" ry="1.8" />
          <path d="M-5.5,-5.5 H5.5" className="rm-suit-line" />
        </g>
      );
    case 'spade':
      return (
        <g className="rm-suit spade">
          <path d="M0,-10 L2.3,-6.5 L2.3,3.6 L-2.3,3.6 L-2.3,-6.5 Z" />
          <rect x="-6.5" y="3.6" width="13" height="2.2" rx="1.1" />
          <rect x="-1.2" y="5.8" width="2.4" height="2.6" />
          <circle cy="9.2" r="1.5" />
        </g>
      );
    case 'bastoni':
      return (
        <g className="rm-suit bastoni">
          <path d="M-5,9 L5,-9" className="rm-suit-stick" />
          <circle cx="-1.6" cy="2.9" r="1.6" />
          <circle cx="1.9" cy="-3.4" r="1.6" />
        </g>
      );
  }
}

const PIPS: Record<number, [number, number][]> = {
  1: [[25, 38]],
  2: [[25, 22], [25, 54]],
  3: [[25, 19], [25, 38], [25, 57]],
  4: [[16, 22], [34, 22], [16, 54], [34, 54]],
  5: [[16, 22], [34, 22], [25, 38], [16, 54], [34, 54]],
  6: [[16, 19], [34, 19], [16, 38], [34, 38], [16, 57], [34, 57]],
  7: [[16, 19], [34, 19], [25, 28.5], [16, 38], [34, 38], [16, 57], [34, 57]],
};

function Face({ card }: { card: Card }) {
  const rank = cardRank(card);
  const suit = cardSuit(card);
  const label = RANK_LABELS[rank] ?? String(rank);
  return (
    <svg viewBox="0 0 50 76" className={`rm-face ${suit}`} role="img" aria-label={cardName(card)}>
      <rect x="0.75" y="0.75" width="48.5" height="74.5" rx="5" className="rm-face-bg" />
      <text x="5" y="10" className="rm-corner">{label}</text>
      <text x="5" y="10" className="rm-corner" transform="rotate(180 25 38)">{label}</text>
      {rank <= 7 ? (
        PIPS[rank].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${rank === 1 ? 1.5 : 0.62})`}>
            <SuitShape suit={suit} />
          </g>
        ))
      ) : (
        <>
          <rect x="10" y="13" width="30" height="50" rx="4" className="rm-figure" />
          <text x="25" y="31" className="rm-figure-label">{label}</text>
          <g transform="translate(25 47) scale(0.9)">
            <SuitShape suit={suit} />
          </g>
        </>
      )}
    </svg>
  );
}

interface Props {
  /** null = carta coperta. */
  card: Card | null;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
}

/** Carta da gioco: un bottone se cliccabile, altrimenti un semplice riquadro. */
export function PlayingCard({ card, className = '', style, onClick, disabled, title }: Props) {
  const cls = `rm-card ${card === null ? 'back' : ''} ${className}`;
  const inner = card === null ? <span className="rm-back" /> : <Face card={card} />;
  if (onClick) {
    return (
      <button type="button" className={cls} style={style} onClick={onClick} disabled={disabled} title={title}>
        {inner}
      </button>
    );
  }
  return (
    <span className={cls} style={style} title={title}>
      {inner}
    </span>
  );
}
