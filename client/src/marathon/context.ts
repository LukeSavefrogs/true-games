import type { GameResult } from '@veroplay/shared';
import { createContext, useContext } from 'react';

/**
 * Set while a local game is played as part of a marathon: the game starts at
 * once with 2 players and its standard rules, and its end screen hands the
 * result to the marathon instead of offering a rematch.
 */
export interface MarathonGame {
  /** The game is over: go on with the marathon. */
  done: (result: GameResult) => void;
}

export const MarathonContext = createContext<MarathonGame | null>(null);

export const useMarathon = () => useContext(MarathonContext);
