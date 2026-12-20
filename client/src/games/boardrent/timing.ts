// Animation times of Board Rent, apart from the board so the game list can
// read BOARD_RENT_MOVE_MS without loading the board.

import { DICE_ROLL_MS } from '../../components/dice/rolling';

/** One square of the walk after a roll. */
export const BOARD_RENT_STEP_MS = 220;
/** Straight to a square (the prison, or where a card sends). */
export const BOARD_RENT_JUMP_MS = 600;

/** How long a card of another player stays, if nobody taps it. */
export const BOARD_RENT_NOTICE_MS = 3500;
/** The same for your own cards and payments. */
export const BOARD_RENT_OWN_NOTICE_MS = 6000;
/** How long the last buildings of another player are pointed out. */
export const BOARD_RENT_BUILT_MS = 4000;
/** How long a rent you paid or collected is shown. */
export const BOARD_RENT_PAID_MS = 4000;
/** How long the news that rents have grown stays. */
export const BOARD_RENT_RENTS_MS = 5000;
/** Shorter for the card that ends the game. */
export const BOARD_RENT_LAST_CARD_MS = 1800;

/**
 * The longest move that can end the game, so the end screen waits for it:
 * the dice, 12 squares, a card and its jump.
 */
export const BOARD_RENT_MOVE_MS = DICE_ROLL_MS + 12 * BOARD_RENT_STEP_MS + BOARD_RENT_LAST_CARD_MS + BOARD_RENT_JUMP_MS;
