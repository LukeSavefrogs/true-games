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
