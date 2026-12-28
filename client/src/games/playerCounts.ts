import { onlinePlayerCounts } from '@veroplay/shared';
import type { GameUi } from '.';

/**
 * How many people can play a game (sorted), e.g. `[1, 2, 4]` for Briscola:
 * 1 if it can be played alone, against the CPU too, then the online counts.
 */
export function playerCounts(game: GameUi): number[] {
  const alone = game.localModes.some((m) => m === 'solo' || m === 'cpu');
  return [...(alone ? [1] : []), ...(game.solo ? [] : onlinePlayerCounts(game.id))];
}
