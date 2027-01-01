// Animation times of the Game of the Goose, apart from the board so the game
// list can read GOOSE_STEP_MS without loading the board.

import type { GooseLast } from '@veroplay/shared';
import { DICE_ROLL_MS } from '../../components/dice/rolling';

/** Duration of the dice animation. */
export const GOOSE_DICE_MS = DICE_ROLL_MS;
/** One square of the walk; a jump (bridge, ladder…) takes longer. */
export const GOOSE_STEP_MS = 300;
export const GOOSE_JUMP_MS = 750;
/** Stop on a goose, before the roll is walked again. */
export const GOOSE_PAUSE_MS = 1300;

/** How many geese the pawn has landed on, after `step` squares of its path. */
export function geeseReached(last: GooseLast, step: number): number {
  // Each goose walks the whole roll again, and jumps only come at the end.
  const geese = last.effects.filter((e) => e.kind === 'goose').length;
  return Math.min(geese, Math.floor(step / (last.dice[0] + last.dice[1])));
}

/** Whether the pawn is on a goose it landed on, not just passing over it. */
export function stopsOnGoose(last: GooseLast, step: number): boolean {
  return step > 0 && geeseReached(last, step) > geeseReached(last, step - 1);
}
