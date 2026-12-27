// Animation times of the Game of the Goose, apart from the board so the game
// list can read GOOSE_STEP_MS without loading the board.

import { DICE_ROLL_MS } from '../../components/dice/rolling';

/** Duration of the dice animation. */
export const GOOSE_DICE_MS = DICE_ROLL_MS;
/** One square of the walk; a jump (bridge, ladder…) takes longer. */
export const GOOSE_STEP_MS = 300;
export const GOOSE_JUMP_MS = 750;
