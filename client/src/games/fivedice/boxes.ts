import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { FiveDiceBox } from '@veroplay/shared';

/** Name of each box of the score sheet, with its fixed points when it has them. */
export const BOX_NAMES: Record<FiveDiceBox, MessageDescriptor> = {
  ones: msg`Assi (1)`,
  twos: msg`Due (2)`,
  threes: msg`Tre (3)`,
  fours: msg`Quattro (4)`,
  fives: msg`Cinque (5)`,
  sixes: msg`Sei (6)`,
  'three-kind': msg`Tris`,
  'four-kind': msg`Poker`,
  full: msg`Full (25)`,
  small: msg`Scala minima (30)`,
  large: msg`Scala massima (40)`,
  five: msg`5 Dice (50)`,
  chance: msg`Chance`,
};
