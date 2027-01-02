import { cardRank, cardSuit, type Card } from '@veroplay/shared';
import type { CSSProperties, PointerEventHandler } from 'react';
import { cardImage, piacentineName } from '../../components/cards/piacentine';
import { Button } from '../../components/ui/Button';

/** "7 of cups", "King of swords"… */
export const cardName = (c: Card) => piacentineName(cardSuit(c), cardRank(c), true);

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
  onPointerDown?: PointerEventHandler;
  disabled?: boolean;
  title?: string;
  /** Animated when it moves (CardMotion). */
  tracked?: boolean;
}

/** Playing card: a button if clickable, otherwise a plain box. */
export function PlayingCard({ card, className = '', style, onClick, onPointerDown, disabled, title, tracked }: Props) {
  const key = tracked && card !== null ? `${card}` : undefined;
  const cls = `rm-card ${card === null ? 'back' : ''} ${className}`;
  const inner = card === null ? <span className="rm-back pc-back" /> : <Face card={card} />;
  if (onClick) {
    return (
      <Button
        className={cls}
        style={style}
        onClick={onClick}
        onPointerDown={onPointerDown}
        disabled={disabled}
        title={title}
        data-card={key}
      >
        {inner}
      </Button>
    );
  }
  return (
    <span className={cls} style={style} title={title} data-card={key}>
      {inner}
    </span>
  );
}
