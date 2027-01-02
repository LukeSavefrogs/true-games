import { msg } from '@lingui/core/macro';
import type { ScopaCard as Card, ScopaSuit } from '@veroplay/shared';
import type { PointerEventHandler } from 'react';
import { cardImage, piacentineName } from '../../components/cards/piacentine';
import { Button } from '../../components/ui/Button';

/** Short rank labels: Jack, Knight and King are translated at render. */
export const RANK_LABEL = ['', 'A', '2', '3', '4', '5', '6', '7', msg`J`, msg`N`, msg`K`];
export const cardName = (c: Card) => piacentineName(c.suit, c.rank);
export const cardKey = (c: Card) => `${c.rank}${c.suit}`;

/** Suit symbols, drawn from scratch. */
export function SuitIcon({ suit, size = 16 }: { suit: ScopaSuit; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`suit suit-${suit}`} aria-hidden>
      {suit === 'coins' && (
        <>
          <circle cx="12" cy="12" r="10" fill="currentColor" />
          <circle cx="12" cy="12" r="6.5" fill="none" stroke="var(--sp-face)" strokeWidth="1.6" />
          <path d="M12 7.5l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z" fill="var(--sp-face)" />
        </>
      )}
      {suit === 'cups' && (
        <path
          fill="currentColor"
          d="M4.5 2.5h15c0 5-3 8.8-6.3 9.4V17c2.6.3 4.3 1.3 4.3 2.6v1.9h-11v-1.9c0-1.3 1.7-2.3 4.3-2.6v-5.1C7.5 11.3 4.5 7.5 4.5 2.5z"
        />
      )}
      {suit === 'swords' && (
        <>
          <path fill="currentColor" d="M12 1l2.2 3v11.5H9.8V4z" />
          <rect x="5.5" y="15.5" width="13" height="2.2" rx="1.1" fill="currentColor" />
          <rect x="10.9" y="17.7" width="2.2" height="3.4" fill="currentColor" />
          <circle cx="12" cy="22" r="1.5" fill="currentColor" />
        </>
      )}
      {suit === 'clubs' && (
        <>
          <path
            fill="currentColor"
            d="M13.6 1.5c2.4.4 3.4 2.5 2.6 4.6L11 21.6c-.5 1.4-3.2.8-2.9-.7l2.6-16.6c.3-1.8 1.3-3 2.9-2.8z"
          />
          <circle cx="15.5" cy="8.6" r="1.6" fill="currentColor" />
          <circle cx="9.3" cy="11.4" r="1.4" fill="currentColor" />
          <circle cx="13.6" cy="14.6" r="1.3" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

interface Props {
  card: Card;
  selected?: boolean;
  /** Highlighted as part of the chosen capture. */
  marked?: boolean;
  dim?: boolean;
  small?: boolean;
  onClick?: () => void;
  onPointerDown?: PointerEventHandler;
  className?: string;
  disabled?: boolean;
  /** Animated when it moves (CardMotion). */
  tracked?: boolean;
}

export function ScopaCardView({
  card,
  selected,
  marked,
  dim,
  small,
  onClick,
  onPointerDown,
  className = '',
  disabled,
  tracked,
}: Props) {
  const key = tracked ? cardKey(card) : undefined;
  const cls = `sp-card sp-${card.suit} ${selected ? 'selected' : ''} ${marked ? 'marked' : ''} ${dim ? 'dim' : ''} ${small ? 'small' : ''} ${className}`;
  const face = <img className="pc-face" src={cardImage(card.suit, card.rank)} alt="" draggable={false} />;
  if (!onClick) {
    return (
      <span className={cls} role="img" aria-label={cardName(card)} data-card={key}>
        {face}
      </span>
    );
  }
  return (
    <Button
      className={cls}
      onClick={onClick}
      onPointerDown={onPointerDown}
      disabled={disabled}
      aria-label={cardName(card)}
      aria-pressed={selected || marked}
      data-card={key}
    >
      {face}
    </Button>
  );
}

/** `card` is the key for the card animations (CardMotion). */
export function CardBack({ small, card }: { small?: boolean; card?: string }) {
  return <span className={`sp-card sp-back pc-back ${small ? 'small' : ''}`} aria-hidden data-card={card} />;
}
