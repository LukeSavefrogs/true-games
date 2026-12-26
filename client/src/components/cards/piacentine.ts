import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';

import { tr } from '../../i18n';
import './piacentine.css';

// Piacentine deck, cropped from "Carte piacentine al completo.jpg" by Florixc
// (Wikimedia Commons, public domain): see src/assets/piacentine/README.md.

export type PiacentineSuit = 'coins' | 'cups' | 'swords' | 'clubs';

const IMAGES = import.meta.glob<string>('../../assets/piacentine/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** URL of the picture of a card (rank 1–10). */
export function cardImage(suit: PiacentineSuit, rank: number): string {
  return IMAGES[`../../assets/piacentine/${suit}-${rank}.webp`];
}

/** Suit names, as used inside a card name ("Ace of coins"). */
export const SUIT_NAMES: Record<PiacentineSuit, MessageDescriptor> = {
  coins: msg({ message: 'Coins', context: 'in a sentence' }),
  cups: msg({ message: 'Cups', context: 'in a sentence' }),
  swords: msg({ message: 'Swords', context: 'in a sentence' }),
  clubs: msg({ message: 'Clubs', context: 'in a sentence' }),
};

/** Rank names (index = rank, 1–10). */
export const RANK_NAMES = [
  '',
  msg`Ace`,
  msg`Two`,
  msg`Three`,
  msg`Four`,
  msg`Five`,
  msg`Six`,
  msg`Seven`,
  msg`Jack`,
  msg`Knight`,
  msg`King`,
];

/**
 * Translated name of a card: "Ace of coins", "Seven of cups". With
 * `digits` the number cards keep their digit: "7 of cups".
 */
export function piacentineName(suit: PiacentineSuit, rank: number, digits = false): string {
  const r = digits && rank > 1 && rank < 8 ? String(rank) : tr(RANK_NAMES[rank]);
  return t`${ph({ rank: r })} of ${ph({ suit: tr(SUIT_NAMES[suit]) })}`;
}
