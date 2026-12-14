import { solFoundationCount, type SoloResultGameId } from '@veroplay/shared';
import { reportSolo } from '../net/solo';
import * as solitaire from './solitaire/saved';
import * as sudoku from './sudoku/saved';

/*
 * Single-player games left halfway stay on the device, to be resumed. Playing
 * another game ends them as lost, reported at once: otherwise a game resumed
 * after others were reported could add up more play time than the server
 * allows since then (see fitSoloBudget), and its win wouldn't count.
 */

/** A game that can be left halfway, with the way to end it. */
interface Resumable {
  gameId: SoloResultGameId;
  /** The local mode that plays it. */
  mode: string;
  /** Ends the saved game, if there is one: reports it as lost and forgets it. */
  end: () => void;
}

const RESUMABLE: Resumable[] = [
  {
    gameId: 'sudoku',
    mode: 'solo',
    end() {
      const saved = sudoku.readSaved();
      if (saved) {
        const { state, seconds } = saved;
        reportSolo({ gameId: 'sudoku', level: state.level, won: false, score: sudoku.sudokuFound(state), seconds });
      }
      sudoku.store(sudoku.SAVED_KEY, null);
    },
  },
  {
    gameId: 'solitaire',
    mode: 'solo',
    end() {
      const saved = solitaire.readSaved();
      if (saved) {
        const { board, seconds } = saved;
        reportSolo({ gameId: 'solitaire', level: String(board.draw), won: false, score: solFoundationCount(board), seconds });
        solitaire.addStats(board.draw, false, seconds);
      }
      solitaire.store(solitaire.SAVED_KEY, null);
    },
  },
];

/** Does this mode of the game keep a game left halfway (so it ends the others itself, once played)? */
export const isResumable = (gameId: string, mode: string) => RESUMABLE.some((r) => r.gameId === gameId && r.mode === mode);

/** Ends the games left halfway, except the one of `gameId` (the game being played, if it's one of them). */
export function endSuspendedGames(gameId?: string) {
  for (const r of RESUMABLE) if (r.gameId !== gameId) r.end();
}
