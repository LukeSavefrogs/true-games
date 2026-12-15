import { msg } from '../i18n';
import type { GameOption, GameOptions } from '../game';

/** Hands a side must win to take a "best of 3" match. */
export const MATCH_WINS = 2;

/**
 * Length of a card game played hand by hand (Briscola, Rubamazzo): a single
 * hand, or the first side to win 2 hands (a tied hand counts for nobody).
 */
export const MATCH_OPTION = {
  id: 'match',
  label: msg('Durata'),
  description: msg('Al meglio di 3: vince chi vince per primo 2 mani; una mano pari non conta.'),
  default: 'single',
  choices: [
    { value: 'single', label: msg('Partita secca (1 mano)') },
    { value: 'best3', label: msg('Al meglio di 3') },
  ],
} as const satisfies GameOption;

/** One finished hand: score of each side (team or player) and who won it. */
export interface MatchHand {
  scores: number[];
  /** Side that won the hand, null when it ended in a tie. */
  winner: number | null;
}

/** Progress of a "best of 3" match; public, the same for everyone. */
export interface MatchProgress {
  /** Hands won by each side. */
  wins: number[];
  /** Finished hands, in order. */
  hands: MatchHand[];
}

/** A new match for `sides` sides, or undefined for a single hand. */
export function newMatch(options: GameOptions | undefined, sides: number): MatchProgress | undefined {
  return options?.match === 'best3' ? { wins: Array<number>(sides).fill(0), hands: [] } : undefined;
}

/** Records a finished hand: the side with the best score wins it, unless it is tied for first. */
export function recordHand(m: MatchProgress, scores: number[]): MatchProgress {
  const best = Math.max(...scores);
  const winner = scores.filter((v) => v === best).length === 1 ? scores.indexOf(best) : null;
  return {
    wins: m.wins.map((w, i) => (i === winner ? w + 1 : w)),
    hands: [...m.hands, { scores, winner }],
  };
}

/** Side that won the match, null while it goes on. */
export function matchWinner(m: MatchProgress): number | null {
  const i = m.wins.findIndex((w) => w >= MATCH_WINS);
  return i < 0 ? null : i;
}

/** Number of the hand being played (from 1). */
export const matchRound = (m: MatchProgress) => m.hands.length + (matchWinner(m) === null ? 1 : 0);
