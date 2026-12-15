import type { BurracoCard } from '@veroplay/shared';
import { CardFace as FrenchFace, cardName as frenchName } from '../kaboo/KabooCard';

/** Same French cards as Kaboo: rank 0 is the joker. */
export const cardName = (c: BurracoCard) => frenchName(c);

export function CardFace({ card, className }: { card: BurracoCard; className?: string }) {
  return <FrenchFace card={card} className={className} />;
}

/** Card back, with the "B" monogram. */
export function CardBack({ className = '' }: { className?: string }) {
  return (
    <span className={`kb-card kb-back ${className}`} aria-hidden>
      <span className="kb-mono">B</span>
    </span>
  );
}
