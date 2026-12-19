// Animation times of Board Rent, apart from the board so the game list can
// read BOARD_RENT_MOVE_MS without loading the board.

import { DICE_ROLL_MS } from '../../components/dice/rolling';

/** One square of the walk after a roll. */
export const BOARD_RENT_STEP_MS = 220;
/** Straight to a square (the prison, or where a card sends). */
export const BOARD_RENT_JUMP_MS = 600;

/**
 * The longest move that can end the game, so the end screen waits for it:
 * the dice, 12 squares and the jump of a card.
 */
export const BOARD_RENT_MOVE_MS = DICE_ROLL_MS + 12 * BOARD_RENT_STEP_MS + BOARD_RENT_JUMP_MS;
