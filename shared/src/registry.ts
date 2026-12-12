import type { TurnBasedGame } from './game';
import { briscola } from './games/briscola';
import { ludo } from './games/ludo';
import { rubamazzo } from './games/rubamazzo';
import { scopa } from './games/scopa';
import { tris } from './games/tris';

// Ogni nuovo gioco va registrato qui.
export const games = { tris, ludo, rubamazzo, scopa, briscola, scartino } satisfies Record<string, TurnBasedGame<any, any>>;
import { scartino } from './games/scartino';

export type GameId = keyof typeof games;

export const isGameId = (id: unknown): id is GameId =>
  typeof id === 'string' && Object.hasOwn(games, id);

export const getGame = (id: GameId) => games[id] as unknown as TurnBasedGame<unknown, unknown>;
