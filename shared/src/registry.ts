import type { TurnBasedGame } from './game';
import { briscola } from './games/briscola';
import { forza4 } from './games/forza4';
import { hangman } from './games/hangman';
import { ludo } from './games/ludo';
import { ncc } from './games/ncc';
import { rps } from './games/rps';
import { rubamazzo } from './games/rubamazzo';
import { scopa } from './games/scopa';
import { tris } from './games/tris';

// Every new game must be registered here.
export const games = { tris, ludo, rubamazzo, scopa, briscola, scartino, hangman, forza4, rps, ncc } satisfies Record<string, TurnBasedGame<any, any>>;
import { scartino } from './games/scartino';

export type GameId = keyof typeof games;

export const isGameId = (id: unknown): id is GameId =>
  typeof id === 'string' && Object.hasOwn(games, id);

export const getGame = (id: GameId) => games[id] as unknown as TurnBasedGame<unknown, unknown>;
