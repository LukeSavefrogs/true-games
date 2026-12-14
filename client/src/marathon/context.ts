import type { GameResult } from '@veroplay/shared';
import { createContext, useContext } from 'react';

/**
 * Set while a local game is played as part of a marathon: the game starts at
 * once with 2 players and its standard rules, and its end screen hands the
 * result to the marathon instead of offering a rematch.
 */
export interface MarathonGame {
  /** The two players (`p1`, `p2`) in seat order: who starts changes from game to game. */
  seats: string[];
  /** The game is over: go on with the marathon. */
  done: (result: GameResult) => void;
}

export const MarathonContext = createContext<MarathonGame | null>(null);

export const useMarathon = () => useContext(MarathonContext);
