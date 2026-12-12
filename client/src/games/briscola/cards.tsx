import type { BriscolaCard, BriscolaSuit } from '@veroplay/shared';
import './briscola.css';

// Our own drawings of the 40-card deck: to be unified later with Scopa and Rubamazzo.

export const SUIT_NAMES: Record<BriscolaSuit, string> = { coppe: 'Coppe', denari: 'Denari', spade: 'Spade', bastoni: 'Bastoni' };
const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', 'F', 'C', 'R'];
const RANK_NAMES = ['', 'Asso', 'Due', 'Tre', 'Quattro', 'Cinque', 'Sei', 'Sette', 'Fante', 'Cavallo', 'Re'];

export const cardName = (c: BriscolaCard) => `${RANK_NAMES[c.rank]} di ${SUIT_NAMES[c.suit]}`;
export const cardKey = (c: BriscolaCard) => `${c.suit}-${c.rank}`;

/** Suit symbol, in a 40×40 box. */
export function SuitIcon({ suit, size = 24 }: { suit: BriscolaSuit; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={`bc-suit s-${suit}`} aria-hidden="true">
      {suit === 'coppe' && (
        <>
          <path d="M7 6h26c0 11-5 17-13 18C12 23 7 17 7 6z" />
          <rect x="18" y="23" width="4" height="8" />
          <path d="M11 36c0-4 4-6 9-6s9 2 9 6z" />
          <path d="M10 9h20" className="bc-detail" />
        </>
      )}
      {suit === 'denari' && (
        <>
          <circle cx="20" cy="20" r="17" />
          <circle cx="20" cy="20" r="11" className="bc-detail" />
          <path d="M20 13l2 5h5l-4 3 2 5-5-3-5 3 2-5-4-3h5z" className="bc-detail-fill" />
        </>
      )}
      {suit === 'spade' && (
        <>
          <path d="M20 2l4 6v20h-8V8z" />
          <rect x="10" y="27" width="20" height="4" rx="2" />
          <rect x="18" y="31" width="4" height="5" />
          <circle cx="20" cy="37" r="2.5" />
          <path d="M20 7v19" className="bc-detail" />
        </>
      )}
      {suit === 'bastoni' && (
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
  disabled?: boolean;
  /** Highlighted card (e.g. the one that took the trick). */
  highlight?: boolean;
  small?: boolean;
  className?: string;
}

export function PlayingCard({ card, onClick, disabled, highlight, small, className = '' }: CardProps) {
  const label = RANK_LABELS[card.rank];
  const figure = card.rank >= 8;
  const cls = `bc-card face s-${card.suit} ${small ? 'small' : ''} ${highlight ? 'highlight' : ''} ${className}`;
  const body = (
    <>
      <span className="bc-corner tl">
        {label}
        <SuitIcon suit={card.suit} size={12} />
      </span>
      <span className={`bc-center ${figure ? 'figure' : ''} ${card.rank === 1 ? 'ace' : ''}`}>
        {figure ? (
          <>
            <b>{label}</b>
            <SuitIcon suit={card.suit} size={22} />
          </>
        ) : (
          <SuitIcon suit={card.suit} size={card.rank === 1 ? 46 : 34} />
        )}
      </span>
      <span className="bc-corner br">
        {label}
        <SuitIcon suit={card.suit} size={12} />
      </span>
    </>
  );
  if (!onClick) {
    return (
      <div className={cls} role="img" aria-label={cardName(card)}>
        {body}
      </div>
    );
  }
  return (
    <button className={cls} onClick={onClick} disabled={disabled} aria-label={cardName(card)}>
      {body}
    </button>
  );
}

export function CardBack({ small, className = '' }: { small?: boolean; className?: string }) {
  return <div className={`bc-card back ${small ? 'small' : ''} ${className}`} aria-hidden="true" />;
}
