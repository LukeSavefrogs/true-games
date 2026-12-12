import type { TurnBasedGame } from './game';
import { tris } from './games/tris';

// Ogni nuovo gioco va registrato qui.
export const games = { tris } satisfies Record<string, TurnBasedGame<any, any>>;

export type GameId = keyof typeof games;

export const isGameId = (id: unknown): id is GameId =>
  typeof id === 'string' && Object.hasOwn(games, id);

export const getGame = (id: GameId) => games[id] as unknown as TurnBasedGame<unknown, unknown>;
