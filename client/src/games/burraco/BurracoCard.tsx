import type { BurracoCard } from '@veroplay/shared';
import { CardFace as FrenchFace, cardName as frenchName } from '../kaboo/KabooCard';

/** Same French cards as Kaboo: rank 0 is the joker. */
export const cardName = (c: BurracoCard) => frenchName(c);

/** With `motion`, the card flies when it changes place (CardMotion). */
export function CardFace({ card, className, motion }: { card: BurracoCard; className?: string; motion?: boolean }) {
  return <FrenchFace card={card} className={className} data-card={motion ? String(card.id) : undefined} />;
}

/** Card back, with the "B" monogram. */
export function CardBack({ className = '' }: { className?: string }) {
  return (
    <span className={`kb-card kb-back ${className}`} aria-hidden>
      <span className="kb-mono">B</span>
    </span>
  );
}
