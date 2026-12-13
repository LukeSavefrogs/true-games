import { NCC_CATEGORY_LABELS, type NccCategory } from '@veroplay/shared';
import { tr } from '../../i18n';

export const CATEGORY_EMOJI: Record<NccCategory, string> = {
  nomi: '🙋',
  cose: '🪑',
  citta: '🏙️',
  animali: '🦊',
  mestieri: '🧑‍🔧',
  cibi: '🍝',
  vip: '⭐',
  colori: '🎨',
};

export const categoryName = (c: NccCategory) => tr(NCC_CATEGORY_LABELS[c]);

/** A category's emoji and name. */
export function CategoryLabel({ category }: { category: NccCategory }) {
  return (
    <span className="ncc-cat">
      <span aria-hidden>{CATEGORY_EMOJI[category]}</span> {categoryName(category)}
    </span>
  );
}

/** The letter of the round, as a big tile. */
export function LetterTile({ letter, small = false }: { letter: string; small?: boolean }) {
  return (
    <span key={letter} className={`ncc-letter ${small ? 'small' : ''}`}>
      {letter}
    </span>
  );
}

/** Points of a word: 10 (only you), 5 (both), 0 (not valid). */
export function PointsBadge({ points }: { points: number }) {
  return <span className={`ncc-points p${points}`}>{points}</span>;
}
