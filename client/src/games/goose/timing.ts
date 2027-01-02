// Animation times of the Game of the Goose, apart from the board so the game
// list can read GOOSE_STEP_MS without loading the board.

import type { GooseEffect, GooseLast } from '@veroplay/shared';
import { DICE_ROLL_MS } from '../../components/dice/rolling';

/** Duration of the dice animation. */
export const GOOSE_DICE_MS = DICE_ROLL_MS;
/** One square of the walk. */
export const GOOSE_STEP_MS = 300;
/** Stop on a goose, bridge, ladder…, before the pawn moves on. */
export const GOOSE_PAUSE_MS = 1000;

/** The special squares the pawn has landed on, after `step` squares of its path. */
export function effectsReached(last: GooseLast, step: number): GooseEffect[] {
  // Every landing comes after a whole roll: each goose walks it again, and a jump ends the move.
  const landings = last.effects.filter((e) => e.kind !== 'bounce' && e.kind !== 'finish');
  return landings.slice(0, Math.floor(step / (last.dice[0] + last.dice[1])));
}

/** Whether the pawn has just landed on a special square, not just passing over it. */
export function stopsOnEffect(last: GooseLast, step: number): boolean {
  return step > 0 && effectsReached(last, step).length > effectsReached(last, step - 1).length;
}
