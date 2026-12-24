import { t, ph, msg } from '@lingui/core/macro';
import { kabooIsRed, type KabooCard } from '@veroplay/shared';
import { Star } from 'lucide-react';
import type { CSSProperties } from 'react';
import { tr } from '../../i18n';
import './kaboo.css';

/** Hearts, diamonds, spades, clubs. */
export const SUITS = ['♥', '♦', '♠', '♣'] as const;
const SUIT_NAMES = [msg`hearts`, msg`diamonds`, msg`spades`, msg`clubs`] as const;

const rankLabel = (rank: number) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[rank] ?? String(rank);

export function cardName(c: KabooCard): string {
  if (c.rank === 0) return t`Joker`;
  const suit = tr(SUIT_NAMES[c.suit!]);
  switch (c.rank) {
    case 1:
      return t`Ace of ${ph({ suit })}`;
    case 11:
      return t`Jack of ${ph({ suit })}`;
    case 12:
      return t`Queen of ${ph({ suit })}`;
    case 13:
      return t`King of ${ph({ suit })}`;
    default:
      return t`${ph({ n: c.rank })} of ${ph({ suit })}`;
  }
}

interface FaceProps {
  card: KabooCard;
  className?: string;
  style?: CSSProperties;
  /** Key for the card animations (CardMotion). */
  'data-card'?: string;
}

/** French card drawn in CSS: rank and suit in the corners, the suit in the middle. */
export function CardFace({ card, className = '', style, 'data-card': key }: FaceProps) {
  if (card.rank === 0) {
    return (
      <span
        className={`kb-card kb-face joker ${className}`}
        style={style}
        role="img"
        aria-label={cardName(card)}
        data-card={key}
      >
        <span className="kb-corner tl">★</span>
        <Star className="kb-pip" aria-hidden />
        <span className="kb-joker">{t`Joker`}</span>
      </span>
    );
  }
  const red = kabooIsRed(card);
  const suit = SUITS[card.suit!];
  const rank = rankLabel(card.rank);
  return (
    <span
      className={`kb-card kb-face ${red ? 'red' : 'black'} ${className}`}
      style={style}
      role="img"
      aria-label={cardName(card)}
      data-card={key}
    >
      <span className="kb-corner tl">
        {rank}
        <small>{suit}</small>
      </span>
      <span className={`kb-pip ${card.rank > 10 ? 'figure' : ''}`} aria-hidden>
        {card.rank > 10 ? rank : suit}
      </span>
      <span className="kb-corner br">
        {rank}
        <small>{suit}</small>
      </span>
    </span>
  );
}

/** Card back, with the "C" monogram (Change!). */
export function CardBack({ className = '' }: { className?: string }) {
  return (
    <span className={`kb-card kb-back ${className}`} aria-hidden>
      <span className="kb-mono">C</span>
    </span>
  );
}
