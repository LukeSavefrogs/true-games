import type { TurnBasedGame } from './game';
import { airhockey } from './games/airhockey';
import { battleship } from './games/battleship';
import { dama } from './games/dama';
import { farkle } from './games/farkle';
import { briscola } from './games/briscola';
import { domino } from './games/domino';
import { forza4 } from './games/forza4';
import { hangman } from './games/hangman';
import { kaboo } from './games/kaboo';
import { ludo } from './games/ludo';
import { memory } from './games/memory';
import { rps } from './games/rps';
import { rubamazzo } from './games/rubamazzo';
import { scopa } from './games/scopa';
import { solitaire } from './games/solitaire';
import { tris } from './games/tris';

// Every new game must be registered here.
export const games = { tris, ludo, rubamazzo, scopa, briscola, scartino, hangman, kaboo, forza4, rps, memory, battleship, airhockey, farkle, solitaire, dama, domino } satisfies Record<string, TurnBasedGame<any, any>>;
import { scartino } from './games/scartino';
import addedAt from './added-at.json';

export type GameId = keyof typeof games;

export const isGameId = (id: unknown): id is GameId =>
  typeof id === 'string' && Object.hasOwn(games, id);

export const getGame = (id: GameId) => games[id] as unknown as TurnBasedGame<unknown, unknown>;

/**
 * Single-player games, played only on the device (e.g. Snake): they have no
 * rooms, results or points, so they aren't in `games`.
 */
export const SOLO_GAMES = ['snake', 'sudoku'] as const;
export type SoloGameId = (typeof SOLO_GAMES)[number];

/**
 * Online games with a single-player mode too (e.g. Solitario Sfida): played
 * alone, their games count only for the single-player missions.
 */
export const SOLO_MODE_GAMES = ['solitaire'] as const satisfies readonly GameId[];

/** Games whose single-player results count for the missions. */
export const SOLO_RESULT_GAMES = [...SOLO_GAMES, ...SOLO_MODE_GAMES] as const;
export type SoloResultGameId = (typeof SOLO_RESULT_GAMES)[number];

/** Any game of the catalog (e.g. to star it), online or single-player. */
export const isCatalogGameId = (id: unknown): id is GameId | SoloGameId =>
  isGameId(id) || SOLO_GAMES.includes(id as SoloGameId);

/**
 * When each game reached the platform (its merge time, ISO): the "Più recenti"
 * order, and the day from which daily missions can ask to play it. A GitHub
 * Action adds a new game after the merge (.github/workflows/game-dates.yml):
 * until then it has no date.
 */
export const ADDED_AT: Partial<Record<GameId | SoloGameId, string>> = addedAt;
