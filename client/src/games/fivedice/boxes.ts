import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import type { FiveDiceBox } from '@veroplay/shared';

/** Name of each box of the score sheet, with its fixed points when it has them. */
export const BOX_NAMES: Record<FiveDiceBox, MessageDescriptor> = {
  ones: msg`Aces (1)`,
  twos: msg`Twos (2)`,
  threes: msg`Threes (3)`,
  fours: msg`Fours (4)`,
  fives: msg`Fives (5)`,
  sixes: msg`Sixes (6)`,
  // The context keeps it apart from the game of the same name.
  'three-kind': msg({ message: 'Three of a kind', context: 'dice' }),
  'four-kind': msg`Four of a kind`,
  full: msg`Full house (25)`,
  small: msg`Small straight (30)`,
  large: msg`Large straight (40)`,
  five: msg`5 Dice (50)`,
  chance: msg`Chance`,
};
