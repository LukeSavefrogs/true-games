import { cardRank, cardSuit, type Card } from '@veroplay/shared';
import type { CSSProperties } from 'react';
import { cardImage, piacentinaName } from '../../components/cards/piacentine';

/** "7 di coppe", "Re di spade"… */
export const cardName = (c: Card) => piacentinaName(cardSuit(c), cardRank(c), true);

function Face({ card }: { card: Card }) {
  return (
    <img className="pc-face" src={cardImage(cardSuit(card), cardRank(card))} alt={cardName(card)} draggable={false} />
  );
}

interface Props {
  /** null = face-down card. */
  card: Card | null;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  /** Animated when it moves (CardMotion). */
  tracked?: boolean;
}

/** Playing card: a button if clickable, otherwise a plain box. */
export function PlayingCard({ card, className = '', style, onClick, disabled, title, tracked }: Props) {
  const key = tracked && card !== null ? `${card}` : undefined;
  const cls = `rm-card ${card === null ? 'back' : ''} ${className}`;
  const inner = card === null ? <span className="rm-back pc-back" /> : <Face card={card} />;
  if (onClick) {
    return (
      <button
        type="button"
        className={cls}
        style={style}
        onClick={onClick}
        disabled={disabled}
        title={title}
        data-card={key}
      >
        {inner}
      </button>
    );
  }
  return (
    <span className={cls} style={style} title={title} data-card={key}>
      {inner}
    </span>
  );
}
