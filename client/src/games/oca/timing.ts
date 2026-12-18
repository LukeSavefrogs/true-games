// Animation times of the Gioco dell'Oca, apart from the board so the game
// list can read OCA_MOVE_MS without loading the board.

import { DICE_ROLL_MS } from '../../components/dice/rolling';

/** Duration of the dice animation. */
export const OCA_DICE_MS = DICE_ROLL_MS;
/** One square of the walk; a jump (bridge, ladder…) takes longer. */
export const OCA_STEP_MS = 300;
export const OCA_JUMP_MS = 750;

/**
 * Time a winning move takes to show, so the end screen waits for it: the
 * longest win walks 27 squares (36, then 9 through the geese at 45 and 54).
 */
export const OCA_MOVE_MS = OCA_DICE_MS + 26 * OCA_STEP_MS + OCA_JUMP_MS;
