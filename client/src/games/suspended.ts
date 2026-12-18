import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { solFoundationCount, type SoloResultGameId } from '@veroplay/shared';
import { reportSolo } from '../net/solo';
import * as g2048 from './2048/saved';
import * as blockpuzzle from './blockpuzzle/saved';
import * as fifteen from './fifteen/saved';
import * as solitaire from './solitaire/saved';
import * as sudoku from './sudoku/saved';

/*
 * Single-player games left halfway stay on the device, to be resumed. Playing
 * another game ends them as lost (after the player confirms, see
 * SuspendedGuard), reported at once: otherwise a game resumed
 * after others were reported could add up more play time than the server
 * allows since then (see fitSoloBudget), and its win wouldn't count.
 */

/** A game that can be left halfway, with the way to end it. */
interface Resumable {
  gameId: SoloResultGameId;
  /** The local mode that plays it. */
  mode: string;
  /** Shown when asking to end it. */
  name: MessageDescriptor;
  /** Is a game left halfway saved? */
  saved: () => boolean;
  /** The saved game counts as won when ended (e.g. 2048 after its 2048 tile); lost otherwise. */
  won?: () => boolean;
  /** Ends the saved game, if there is one: reports it as lost and forgets it. */
  end: () => void;
}

const RESUMABLE: Resumable[] = [
  {
    gameId: 'sudoku',
    mode: 'solo',
    name: msg`Sudoku`,
    saved: () => sudoku.readSaved() !== null,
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
    name: msg`Solitario`,
    saved: () => solitaire.readSaved() !== null,
    end() {
      const saved = solitaire.readSaved();
      if (saved) {
        const { board, seconds } = saved;
        reportSolo({
          gameId: 'solitaire',
          level: String(board.draw),
          won: false,
          score: solFoundationCount(board),
          seconds,
        });
        solitaire.addStats(board.draw, false, seconds);
      }
      solitaire.store(solitaire.SAVED_KEY, null);
    },
  },
  {
    gameId: '2048',
    mode: 'solo',
    name: msg`2048`,
    saved: () => g2048.readSaved() !== null,
    won: () => g2048.readSaved()?.state.won === true,
    end() {
      const saved = g2048.readSaved();
      // It counts with the biggest tile made, won if it's 2048 or more.
      if (saved) reportSolo(g2048.g2048Result(saved.state, saved.seconds));
      g2048.store(g2048.SAVED_KEY, null);
    },
  },
  {
    gameId: 'fifteen',
    mode: 'solo',
    name: msg`Gioco del 15`,
    saved: () => fifteen.readSaved() !== null,
    end() {
      const saved = fifteen.readSaved();
      if (saved) reportSolo(fifteen.fifteenResult(saved.state, saved.seconds));
      fifteen.store(fifteen.SAVED_KEY, null);
    },
  },
  {
    gameId: 'blockpuzzle',
    mode: 'solo',
    name: msg`Puzzle di blocchi`,
    saved: () => blockpuzzle.readSaved() !== null,
    end() {
      const saved = blockpuzzle.readSaved();
      // It counts with the points made so far, and may set the record.
      if (saved) {
        reportSolo(blockpuzzle.blockPuzzleResult(saved.state, saved.seconds));
        blockpuzzle.saveBest(saved.state.size, saved.state.score);
      }
      blockpuzzle.store(blockpuzzle.SAVED_KEY, null);
    },
  },
];

/** Does this mode of the game keep a game left halfway (so it asks to end the others itself, once started)? */
export const isResumable = (gameId: string, mode: string) =>
  RESUMABLE.some((r) => r.gameId === gameId && r.mode === mode);

/** Ends the games left halfway, except the one of `gameId` (the game being played, if it's one of them). */
export function endSuspendedGames(gameId?: string) {
  for (const r of RESUMABLE) if (r.gameId !== gameId) r.end();
}

/** The games left halfway (name, and whether ending it counts as won), except the one of `gameId`. */
export const suspendedGames = (gameId?: string) =>
  RESUMABLE.filter((r) => r.gameId !== gameId && r.saved()).map((r) => ({ name: r.name, won: r.won?.() ?? false }));
