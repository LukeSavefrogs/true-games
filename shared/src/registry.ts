import type { GameOptions, TurnBasedGame } from './game';
import { airhockey } from './games/airhockey';
import { battleship } from './games/battleship';
import { boardrent } from './games/boardrent';
import { chess } from './games/chess';
import { checkers } from './games/checkers';
import { farkle } from './games/farkle';
import { fivedice } from './games/fivedice';
import { habanero } from './games/habanero';
import { briscola } from './games/briscola';
import { domino } from './games/domino';
import { drawpass } from './games/drawpass';
import { burraco } from './games/burraco';
import { line4 } from './games/line4';
import { hangman } from './games/hangman';
import { kaboo } from './games/kaboo';
import { ludo } from './games/ludo';
import { memory } from './games/memory';
import { goose } from './games/goose';
import { rps } from './games/rps';
import { rubamazzo } from './games/rubamazzo';
import { scopa } from './games/scopa';
import { paddles } from './games/paddles';
import { papersecrets } from './games/papersecrets';
import { solitaire } from './games/solitaire';
import { sudoku } from './games/sudoku';
import { mole } from './games/mole';
import { tictactoe } from './games/tictactoe';

// Every new game must be registered here.
export const games = {
  tictactoe,
  ludo,
  rubamazzo,
  scopa,
  briscola,
  scartino,
  hangman,
  kaboo,
  line4,
  rps,
  memory,
  battleship,
  airhockey,
  farkle,
  solitaire,
  checkers,
  domino,
  sudoku,
  mole,
  burraco,
  goose,
  chess,
  fivedice,
  habanero,
  drawpass,
  boardrent,
  papersecrets,
  paddles,
} satisfies Record<string, TurnBasedGame<any, any>>;
import { scartino } from './games/scartino';

export type GameId = keyof typeof games;

export const isGameId = (id: unknown): id is GameId => typeof id === 'string' && Object.hasOwn(games, id);

export const getGame = (id: GameId) => games[id] as unknown as TurnBasedGame<unknown, unknown>;

/**
 * Single-player games, played only on the device (e.g. Snake): they have no
 * rooms, results or points, so they aren't in `games`.
 */
export const SOLO_GAMES = ['snake', '2048', 'fifteen', 'blocks', 'blockpuzzle', 'brickbreaker'] as const;
export type SoloGameId = (typeof SOLO_GAMES)[number];

/**
 * Online games with a single-player mode too (e.g. Solitaire, Sudoku): played
 * alone, their games count only for the single-player missions.
 */
export const SOLO_MODE_GAMES = ['solitaire', 'sudoku', 'mole'] as const satisfies readonly GameId[];

/**
 * Games without a winner (e.g. party games where everyone writes a story):
 * they end in a draw for everyone, so no marathons and no missions to win them.
 */
export const NO_WINNER_GAMES = ['drawpass', 'papersecrets'] as const satisfies readonly GameId[];
export type WinnableGameId = Exclude<GameId, (typeof NO_WINNER_GAMES)[number]>;

export const hasWinner = (id: GameId): id is WinnableGameId => !(NO_WINNER_GAMES as readonly GameId[]).includes(id);

/** The same for a room, as some modes of those games have a winner (e.g. Sketch & Guess in DrawPass). */
export const roomHasWinner = (id: GameId, options: GameOptions): boolean =>
  getGame(id).hasWinner?.(options) ?? hasWinner(id);

/** Games whose single-player results count for the missions. */
export const SOLO_RESULT_GAMES = [...SOLO_GAMES, ...SOLO_MODE_GAMES] as const;
export type SoloResultGameId = (typeof SOLO_RESULT_GAMES)[number];

/** Any game of the catalog (e.g. to star it), online or single-player. */
export const isCatalogGameId = (id: unknown): id is GameId | SoloGameId =>
  isGameId(id) || SOLO_GAMES.includes(id as SoloGameId);

/**
 * When each game reached the platform (merge time, ISO with Rome offset): the
 * fallback of the "Più recenti" order, and the day from which daily missions
 * can ask to play it. Set a new game's line right before merging it.
 */
export const ADDED_AT: Record<GameId | SoloGameId, string> = {
  tictactoe: '2026-12-12T21:22:00+01:00',
  ludo: '2026-12-12T21:50:42+01:00',
  rubamazzo: '2026-12-12T23:13:17+01:00',
  scopa: '2026-12-12T23:14:20+01:00',
  briscola: '2026-12-12T23:15:31+01:00',
  scartino: '2026-12-12T23:16:15+01:00',
  hangman: '2026-12-13T12:00:00+01:00',
  rps: '2026-12-13T17:00:00+01:00',
  kaboo: '2026-12-13T17:30:00+01:00',
  line4: '2026-12-13T18:00:00+01:00',
  memory: '2026-12-14T09:53:47+01:00',
  battleship: '2026-12-14T09:58:30+01:00',
  airhockey: '2026-12-14T10:35:05+01:00',
  snake: '2026-12-14T13:27:31+01:00',
  sudoku: '2026-12-14T18:15:55+01:00',
  farkle: '2026-12-14T18:46:58+01:00',
  solitaire: '2026-12-14T19:17:55+01:00',
  checkers: '2026-12-14T20:19:10+01:00',
  domino: '2026-12-14T22:59:39+01:00',
  chess: '2026-12-15T16:40:00+01:00',
  '2048': '2026-12-15T14:24:36+01:00',
  burraco: '2026-12-15T20:56:50+01:00',
  goose: '2026-12-15T14:52:34+01:00',
  fifteen: '2026-12-15T19:05:52+01:00',
  fivedice: '2026-12-16T14:16:52+01:00',
  mole: '2026-12-17T16:54:40+01:00',
  blocks: '2026-12-18T13:36:55+01:00',
  habanero: '2026-12-18T13:59:50+01:00',
  blockpuzzle: '2026-12-18T16:50:25+01:00',
  brickbreaker: '2026-12-26T18:34:53+01:00',
  drawpass: '2026-12-23T15:20:05+01:00',
  boardrent: '2026-12-19T15:04:20+01:00',
  papersecrets: '2026-12-21T11:51:47+01:00',
  // Set again right before merging.
  paddles: '2026-12-26T21:30:00+01:00',
};

/** Kinds of games, to browse the catalog by category. */
export const CATEGORIES = [
  'cards',
  'board',
  'dice',
  'strategy',
  'puzzle',
  'words',
  'arcade',
  'quick',
  'party',
] as const;
export type GameCategory = (typeof CATEGORIES)[number];

/** The categories of each game of the catalog (the first is its main one). */
export const CATEGORY: Record<GameId | SoloGameId, readonly [GameCategory, ...GameCategory[]]> = {
  briscola: ['cards'],
  scopa: ['cards'],
  rubamazzo: ['cards'],
  scartino: ['cards'],
  kaboo: ['cards'],
  habanero: ['cards'],
  burraco: ['cards', 'strategy'],
  solitaire: ['cards', 'puzzle'],
  ludo: ['board', 'dice'],
  goose: ['board', 'dice'],
  boardrent: ['board', 'strategy'],
  farkle: ['dice'],
  fivedice: ['dice'],
  chess: ['board', 'strategy'],
  checkers: ['board', 'strategy'],
  tictactoe: ['board', 'strategy', 'quick'],
  line4: ['board', 'strategy', 'quick'],
  battleship: ['board', 'strategy'],
  domino: ['board', 'strategy'],
  sudoku: ['puzzle'],
  '2048': ['puzzle', 'arcade'],
  fifteen: ['puzzle'],
  blocks: ['puzzle', 'arcade'],
  blockpuzzle: ['puzzle'],
  memory: ['puzzle', 'arcade', 'quick'],
  hangman: ['words', 'quick'],
  drawpass: ['party', 'words'],
  papersecrets: ['party'],
  snake: ['arcade'],
  brickbreaker: ['arcade'],
  mole: ['arcade', 'quick'],
  airhockey: ['arcade', 'quick'],
  paddles: ['arcade', 'quick'],
  rps: ['quick'],
};

/**
 * When a game first played alone got its online mode (merge time, as in
 * ADDED_AT): online, it counts as added then (e.g. for the daily missions).
 * Set the line right before merging, like ADDED_AT.
 */
export const ONLINE_SINCE: Partial<Record<GameId, string>> = {
  sudoku: '2026-12-15T13:01:41+01:00',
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
