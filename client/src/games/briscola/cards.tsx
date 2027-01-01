import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { BriscolaCard, BriscolaSuit } from '@veroplay/shared';
import type { PointerEventHandler } from 'react';
import { cardImage, piacentineName } from '../../components/cards/piacentine';
import { Button } from '../../components/ui/Button';
import './briscola.css';

/** Suit names (capitalized, on their own): translate with tr() at render. */
export const SUIT_NAMES: Record<BriscolaSuit, MessageDescriptor> = {
  cups: msg`Cups`,
  coins: msg`Coins`,
  swords: msg`Swords`,
  clubs: msg`Clubs`,
};

/** Translated name of a card ("Ace of cups"). */
export const cardName = (c: BriscolaCard) => piacentineName(c.suit, c.rank);
export const cardKey = (c: BriscolaCard) => `${c.suit}-${c.rank}`;

/** Suit symbol, in a 40×40 box. */
export function SuitIcon({ suit, size = 24 }: { suit: BriscolaSuit; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={`bc-suit s-${suit}`} aria-hidden="true">
      {suit === 'cups' && (
        <>
          <path d="M7 6h26c0 11-5 17-13 18C12 23 7 17 7 6z" />
          <rect x="18" y="23" width="4" height="8" />
          <path d="M11 36c0-4 4-6 9-6s9 2 9 6z" />
          <path d="M10 9h20" className="bc-detail" />
        </>
      )}
      {suit === 'coins' && (
        <>
          <circle cx="20" cy="20" r="17" />
          <circle cx="20" cy="20" r="11" className="bc-detail" />
          <path d="M20 13l2 5h5l-4 3 2 5-5-3-5 3 2-5-4-3h5z" className="bc-detail-fill" />
        </>
      )}
      {suit === 'swords' && (
        <>
          <path d="M20 2l4 6v20h-8V8z" />
          <rect x="10" y="27" width="20" height="4" rx="2" />
          <rect x="18" y="31" width="4" height="5" />
          <circle cx="20" cy="37" r="2.5" />
          <path d="M20 7v19" className="bc-detail" />
        </>
      )}
      {suit === 'clubs' && (
        <>
          <path d="M26 3c5 1 7 5 5 9L17 37c-2 3-7 1-6-2L20 8c1-3 3-5 6-5z" />
          <circle cx="27" cy="14" r="2.6" className="bc-detail-fill" />
          <circle cx="20" cy="24" r="2.3" className="bc-detail-fill" />
          <circle cx="15" cy="32" r="1.8" className="bc-detail-fill" />
        </>
      )}
    </svg>
  );
}

interface CardProps {
  card: BriscolaCard;
  onClick?: () => void;
  onPointerDown?: PointerEventHandler;
  disabled?: boolean;
  /** Highlighted card (e.g. the one that took the trick). */
  highlight?: boolean;
  small?: boolean;
  className?: string;
  /** Key for the card animations (CardMotion). */
  'data-card'?: string;
}

export function PlayingCard({
  card,
  onClick,
  onPointerDown,
  disabled,
  highlight,
  small,
  className = '',
  'data-card': key,
}: CardProps) {
  const cls = `bc-card face ${small ? 'small' : ''} ${highlight ? 'highlight' : ''} ${className}`;
  const body = <img className="pc-face" src={cardImage(card.suit, card.rank)} alt="" draggable={false} />;
  if (!onClick) {
    return (
      <div className={cls} role="img" aria-label={cardName(card)} data-card={key}>
        {body}
      </div>
    );
  }
  return (
    <Button
      className={cls}
      onClick={onClick}
      onPointerDown={onPointerDown}
      disabled={disabled}
      aria-label={cardName(card)}
      data-card={key}
    >
      {body}
    </Button>
  );
}

/** `card` and `spot` are for the card animations (CardMotion). */
export function CardBack({
  small,
  className = '',
  card,
  spot,
}: {
  small?: boolean;
  className?: string;
  card?: string;
  spot?: string;
}) {
  return (
    <div
      className={`bc-card back pc-back ${small ? 'small' : ''} ${className}`}
      aria-hidden="true"
      data-card={card}
      data-spot={spot}
    />
  );
}
