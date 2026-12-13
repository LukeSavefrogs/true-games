import type { MessageDescriptor } from '@lingui/core';
import { t, ph, msg } from '@lingui/core/macro';

import { tr } from '../../i18n';
import './piacentine.css';

// Piacentine deck, cropped from "Carte piacentine al completo.jpg" by Florixc
// (Wikimedia Commons, public domain): see src/assets/piacentine/README.md.

export type PiacentineSuit = 'denari' | 'coppe' | 'spade' | 'bastoni';

const IMAGES = import.meta.glob<string>('../../assets/piacentine/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** URL of the picture of a card (rank 1–10). */
export function cardImage(suit: PiacentineSuit, rank: number): string {
  return IMAGES[`../../assets/piacentine/${suit}-${rank}.webp`];
}

/** Suit names, as used inside a card name ("Asso di denari"). */
export const SUIT_NAMES: Record<PiacentineSuit, MessageDescriptor> = {
  denari: msg`denari`,
  coppe: msg`coppe`,
  spade: msg`spade`,
  bastoni: msg`bastoni`,
};

/** Rank names (index = rank, 1–10). */
export const RANK_NAMES = [
  '',
  msg`Asso`,
  msg`Due`,
  msg`Tre`,
  msg`Quattro`,
  msg`Cinque`,
  msg`Sei`,
  msg`Sette`,
  msg`Fante`,
  msg`Cavallo`,
  msg`Re`,
];

/**
 * Translated name of a card: "Asso di denari", "Sette di coppe". With
 * `digits` the number cards keep their digit: "7 di coppe".
 */
export function piacentinaName(suit: PiacentineSuit, rank: number, digits = false): string {
  const r = digits && rank > 1 && rank < 8 ? String(rank) : tr(RANK_NAMES[rank]);
  return t`${ph({ rank: r })} di ${ph({ suit: tr(SUIT_NAMES[suit]) })}`;
}
