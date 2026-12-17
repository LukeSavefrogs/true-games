import { msg, ph, t } from '@lingui/core/macro';
import { solIsRed, solRank, solSuit, type SolCard } from '@veroplay/shared';
import type { CSSProperties, HTMLAttributes } from 'react';
import { tr } from '../../i18n';

/** Hearts, diamonds, spades, clubs (the order of the shared rules). */
export const SUITS = ['♥', '♦', '♠', '♣'] as const;
const SUIT_NAMES = [msg`cuori`, msg`quadri`, msg`picche`, msg`fiori`] as const;

export const rankLabel = (rank: number) => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' })[rank] ?? String(rank);

export function cardName(c: SolCard): string {
  const suit = tr(SUIT_NAMES[solSuit(c)]);
  switch (solRank(c)) {
    case 1:
      return t`Asso di ${ph({ suit })}`;
    case 11:
      return t`Jack di ${ph({ suit })}`;
    case 12:
      return t`Donna di ${ph({ suit })}`;
    case 13:
      return t`Re di ${ph({ suit })}`;
    default:
      return t`${ph({ n: solRank(c) })} di ${ph({ suit })}`;
  }
}

interface Props extends HTMLAttributes<HTMLSpanElement> {
  card: SolCard;
}

/** French card drawn in CSS: rank and suit in the corners, the suit (or the figure's letter) in the middle. */
export function CardFace({ card, className = '', ...rest }: Props) {
  const rank = rankLabel(solRank(card));
  const suit = SUITS[solSuit(card)];
  const figure = solRank(card) > 10;
  return (
    <span
      className={`sol-card sol-face ${solIsRed(card) ? 'red' : 'black'} ${className}`}
      role="img"
      aria-label={cardName(card)}
      {...rest}
    >
      <span className="sol-corner tl">
        {rank}
        <small>{suit}</small>
      </span>
      <span className={`sol-pip ${figure ? 'figure' : ''}`} aria-hidden>
        {figure ? rank : suit}
      </span>
      <span className="sol-corner br" aria-hidden>
        {rank}
        <small>{suit}</small>
      </span>
    </span>
  );
}

export function CardBack({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <span className={`sol-card sol-back ${className}`} style={style} aria-hidden />;
}
