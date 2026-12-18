import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { CATEGORIES, type GameCategory } from '@veroplay/shared';
import { Crown, Dices, Gamepad2, Grid2x2, type LucideIcon, Puzzle, Spade, WholeWord, Zap } from 'lucide-react';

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
};

/** The categories in catalog order, with their name and icon. */
export const CATEGORY_FILTERS = CATEGORIES.map((value) => ({ value, ...CATEGORY_LABELS[value] }));
