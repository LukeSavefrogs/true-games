import { cardRank, cardSuit, type Card } from '@veroplay/shared';
import type { CSSProperties } from 'react';
import { cardImage } from '../../components/cards/piacentine';

const RANK_NAMES: Record<number, string> = { 1: 'Asso', 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
/** "7 di coppe", "Re di spade"… */
export const cardName = (c: Card) => `${RANK_NAMES[cardRank(c)] ?? cardRank(c)} di ${cardSuit(c)}`;

function Face({ card }: { card: Card }) {
  return <img className="pc-face" src={cardImage(cardSuit(card), cardRank(card))} alt={cardName(card)} draggable={false} />;
}

interface Props {
  /** null = face-down card. */
  card: Card | null;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
}

/** Playing card: a button if clickable, otherwise a plain box. */
export function PlayingCard({ card, className = '', style, onClick, disabled, title }: Props) {
  const cls = `rm-card ${card === null ? 'back' : ''} ${className}`;
  const inner = card === null ? <span className="rm-back pc-back" /> : <Face card={card} />;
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
