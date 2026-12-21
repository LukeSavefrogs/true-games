import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { CATEGORIES, CATEGORY, type GameCategory, type GameId, type SoloGameId } from '@veroplay/shared';
import {
  Crown,
  Dices,
  Gamepad2,
  Grid2x2,
  type LucideIcon,
  PartyPopper,
  Puzzle,
  Spade,
  WholeWord,
  Zap,
} from 'lucide-react';
import allArt from '../assets/categories/all.webp';
import arcadeArt from '../assets/categories/arcade.webp';
import boardArt from '../assets/categories/board.webp';
import cardsDiceArt from '../assets/categories/cards-dice.webp';
import casualArt from '../assets/categories/casual.webp';
import logicArt from '../assets/categories/logic.webp';

/** Name and icon of each game category, for the catalog filters and the game page. */
export const CATEGORY_LABELS: Record<GameCategory, { label: MessageDescriptor; icon: LucideIcon }> = {
  cards: { label: msg`Carte`, icon: Spade },
  board: { label: msg`Tavolo`, icon: Grid2x2 },
  dice: { label: msg`Dadi`, icon: Dices },
  strategy: { label: msg`Strategia`, icon: Crown },
  puzzle: { label: msg`Rompicapo`, icon: Puzzle },
  words: { label: msg`Parole`, icon: WholeWord },
  arcade: { label: msg`Arcade`, icon: Gamepad2 },
  quick: { label: msg`Rapidi`, icon: Zap },
  party: { label: msg`Party`, icon: PartyPopper },
};

/** The categories in catalog order, with their name and icon. */
export const CATEGORY_FILTERS = CATEGORIES.map((value) => ({ value, ...CATEGORY_LABELS[value] }));

/** The cards of the catalog's first page, in order (also their URL: `/games/<id>`). */
export const SECTION_IDS = ['all', 'board', 'cards-dice', 'arcade', 'casual', 'logic'] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/**
 * Each section shows the games with at least one of its categories, so a game
 * can be in several sections; `null` is the whole catalog.
 */
export const SECTIONS: Record<
  SectionId,
  { label: MessageDescriptor; art: string; categories: readonly GameCategory[] | null }
> = {
  all: { label: msg`Tutti i giochi`, art: allArt, categories: null },
  board: { label: msg`Tavolo`, art: boardArt, categories: ['board'] },
  'cards-dice': { label: msg`Carte e Dadi`, art: cardsDiceArt, categories: ['cards', 'dice'] },
  arcade: { label: msg`Arcade`, art: arcadeArt, categories: ['arcade'] },
  casual: { label: msg`Casual`, art: casualArt, categories: ['quick', 'party'] },
  logic: { label: msg`Logica`, art: logicArt, categories: ['puzzle', 'words'] },
};

export const isSectionId = (id: unknown): id is SectionId => SECTION_IDS.includes(id as SectionId);

export function inSection(game: GameId | SoloGameId, section: SectionId): boolean {
  const { categories } = SECTIONS[section];
  return categories === null || CATEGORY[game].some((c) => categories.includes(c));
}
