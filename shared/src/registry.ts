import type { TurnBasedGame } from './game';
import { airhockey } from './games/airhockey';
import { battleship } from './games/battleship';
import { chess } from './games/chess';
import { dama } from './games/dama';
import { farkle } from './games/farkle';
import { fivedice } from './games/fivedice';
import { briscola } from './games/briscola';
import { domino } from './games/domino';
import { burraco } from './games/burraco';
import { forza4 } from './games/forza4';
import { hangman } from './games/hangman';
import { kaboo } from './games/kaboo';
import { ludo } from './games/ludo';
import { memory } from './games/memory';
import { oca } from './games/oca';
import { rps } from './games/rps';
import { rubamazzo } from './games/rubamazzo';
import { scopa } from './games/scopa';
import { solitaire } from './games/solitaire';
import { sudoku } from './games/sudoku';
import { tris } from './games/tris';

// Every new game must be registered here.
export const games = {
  tris,
  ludo,
  rubamazzo,
  scopa,
  briscola,
  scartino,
  hangman,
  kaboo,
  forza4,
  rps,
  memory,
  battleship,
  airhockey,
  farkle,
  solitaire,
  dama,
  domino,
  sudoku,
  burraco,
  oca,
  chess,
  fivedice,
} satisfies Record<string, TurnBasedGame<any, any>>;
import { scartino } from './games/scartino';

export type GameId = keyof typeof games;

export const isGameId = (id: unknown): id is GameId => typeof id === 'string' && Object.hasOwn(games, id);

export const getGame = (id: GameId) => games[id] as unknown as TurnBasedGame<unknown, unknown>;

/**
 * Single-player games, played only on the device (e.g. Snake): they have no
 * rooms, results or points, so they aren't in `games`.
 */
export const SOLO_GAMES = ['snake', '2048', 'fifteen'] as const;
export type SoloGameId = (typeof SOLO_GAMES)[number];

/**
 * Online games with a single-player mode too (e.g. Solitario Sfida, Sudoku): played
 * alone, their games count only for the single-player missions.
 */
export const SOLO_MODE_GAMES = ['solitaire', 'sudoku'] as const satisfies readonly GameId[];

/** Games whose single-player results count for the missions. */
export const SOLO_RESULT_GAMES = [...SOLO_GAMES, ...SOLO_MODE_GAMES] as const;
export type SoloResultGameId = (typeof SOLO_RESULT_GAMES)[number];

/** Any game of the catalog (e.g. to star it), online or single-player. */
export const isCatalogGameId = (id: unknown): id is GameId | SoloGameId =>
  isGameId(id) || SOLO_GAMES.includes(id as SoloGameId);

/**
 * When each game reached the platform (merge time, ISO in UTC): the
 * fallback of the "Più recenti" order, and the day from which daily missions
 * can ask to play it. Set a new game's line right before merging it.
 */
export const ADDED_AT: Record<GameId | SoloGameId, string> = {
  tris: '2026-12-12T20:22:00Z',
  ludo: '2026-12-12T20:50:42Z',
  rubamazzo: '2026-12-12T22:13:17Z',
  scopa: '2026-12-12T22:14:20Z',
  briscola: '2026-12-12T22:15:31Z',
  scartino: '2026-12-12T22:16:15Z',
  hangman: '2026-12-13T11:00:00Z',
  rps: '2026-12-13T16:00:00Z',
  kaboo: '2026-12-13T16:30:00Z',
  forza4: '2026-12-13T17:00:00Z',
  memory: '2026-12-14T08:53:47Z',
  battleship: '2026-12-14T08:58:30Z',
  airhockey: '2026-12-14T09:35:05Z',
  snake: '2026-12-14T12:27:31Z',
  sudoku: '2026-12-14T17:15:55Z',
  farkle: '2026-12-14T17:46:58Z',
  solitaire: '2026-12-14T18:17:55Z',
  dama: '2026-12-14T19:19:10Z',
  domino: '2026-12-14T21:59:39Z',
  chess: '2026-12-15T15:40:00Z',
  '2048': '2026-12-15T13:24:36Z',
  burraco: '2026-12-15T19:56:50Z',
  oca: '2026-12-15T13:52:34Z',
  fifteen: '2026-12-15T18:05:52Z',
  fivedice: '2026-12-16T13:16:52Z',
};

/**
 * When a game first played alone got its online mode (merge time, as in
 * ADDED_AT): online, it counts as added then (e.g. for the daily missions).
 * Set the line right before merging, like ADDED_AT.
 */
export const ONLINE_SINCE: Partial<Record<GameId, string>> = {
  sudoku: '2026-12-15T12:01:41Z',
};

/**
 * How many players can play a game (sorted), e.g. `[2, 4]` for Briscola or
 * `[1, 2]` for Sudoku: 1 for single-player games and modes, then the online
 * counts its rules accept.
 */
export function playerCounts(id: GameId | SoloGameId): number[] {
  if (!isGameId(id)) return [1];
  const game = getGame(id);
  const counts: number[] = (SOLO_MODE_GAMES as readonly GameId[]).includes(id) ? [1] : [];
  for (let n = game.minPlayers; n <= game.maxPlayers; n++) if (!game.checkPlayers?.(n)) counts.push(n);
  return counts;
}
