import type { GooseBoardId } from '@veroplay/shared';
import { useEffect } from 'react';

/*
 * The board on screen (played, or being chosen): the rules open on it. They
 * are drawn by the room bar, outside the game, so they can't get it as a prop.
 */
let shown: GooseBoardId = 'classic';

export const shownBoard = () => shown;

export function useShownBoard(board: GooseBoardId) {
  useEffect(() => {
    shown = board;
    return () => {
      shown = 'classic';
    };
  }, [board]);
}
