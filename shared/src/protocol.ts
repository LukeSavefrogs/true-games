import type { Lang, MsgParams } from './i18n';
import type { GameOptions, GameResult, PlayerId } from './game';
import type { Progress } from './avatars';
import type { MissionStatus } from './missions';
import type { Reaction } from './reactions';
import type { Outcome } from './points';
import type { GameId } from './registry';

export type Ack<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string; params?: MsgParams };

/** Registered account, as the client sees it. */
export interface Account {
  username: string;
  email: string;
  /** Chosen avatar id, null for the default (the initial). */
  avatar: string | null;
  /** Language of the site, null until chosen. */
  lang: Lang | null;
  /** Registration date, `YYYY-MM-DD HH:MM:SS` UTC. */
  createdAt: string;
}

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  /** Avatar id of accounts, null for guests and the default. */
  avatar: string | null;
  connected: boolean;
}

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface RoomView {
  code: string;
  gameId: GameId;
  hostId: PlayerId;
  players: PlayerInfo[];
  minPlayers: number;
  maxPlayers: number;
  /** Screens connected in spectator mode. */
  spectators: number;
  status: RoomStatus;
  /** Rule variants chosen by the host. */
  options: GameOptions;
  state: unknown;
  result: GameResult | null;
  /** Points each participant earned in the finished game, null until it ends. */
  awarded: Record<PlayerId, number> | null;
}

export interface StatLine {
  points: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface LeaderboardRow extends StatLine {
  playerId: PlayerId;
  name: string;
  avatar: string | null;
  /** Level from the player's total points (all games, even in a game's ranking). */
  level: number;
}

export interface PlayerStats {
  playerId: PlayerId;
  /** Points include the missions' bonus (`bonus`). */
  total: StatLine & { rank: number | null; bonus: number };
  perGame: (StatLine & { gameId: string })[];
  recent: { gameId: string; outcome: Outcome; points: number; playedAt: string }[];
  /** Input of the avatar unlock rules. */
  progress: Progress;
}

/** Per-player data used to order the home catalog. */
export interface CatalogPrefs {
  /** Starred games, oldest first. */
  favorites: string[];
  /** Online games played, by game id. */
  plays: Record<string, number>;
}

export interface ClientToServer {
  'room:create': (p: { gameId: string; name: string }, ack: (r: Ack<{ code: string }>) => void) => void;
  'room:join': (p: { code: string; name: string }, ack: (r: Ack<{ code: string; you: PlayerId }>) => void) => void;
  /** Watches a room without taking a seat (spectator screen). */
  'room:watch': (p: { code: string }, ack: (r: Ack<{ code: string }>) => void) => void;
  /** Leaves the room, either as a player or as a spectator. */
  'room:leave': () => void;
  /** The host changes the rule variants (not during the game). */
  'room:options': (p: { options: unknown }, ack: (r: Ack) => void) => void;
  'game:start': (ack: (r: Ack) => void) => void;
  'game:move': (move: unknown, ack: (r: Ack) => void) => void;
  /** Sends an emoji or a preset phrase to the other players in the room. */
  'room:react': (p: { reaction: string }, ack: (r: Ack) => void) => void;
  'stats:leaderboard': (p: { gameId: string | null }, ack: (r: Ack<{ rows: LeaderboardRow[] }>) => void) => void;
  'stats:me': (ack: (r: Ack<{ stats: PlayerStats }>) => void) => void;
  /** Today's daily missions and the long-term ones, with their progress. */
  'missions:me': (ack: (r: Ack<{ missions: MissionStatus[] }>) => void) => void;
  'catalog:prefs': (ack: (r: Ack<{ prefs: CatalogPrefs }>) => void) => void;
  /** Stars or unstars a game for the current player. */
  'catalog:favorite': (p: { gameId: string; favorite: boolean }, ack: (r: Ack) => void) => void;
}

export interface ServerToClient {
  'room:update': (room: RoomView) => void;
  /** The room no longer exists (all players have left). */
  'room:closed': (code: string) => void;
  /** A player in the room sent a reaction. */
  'room:reaction': (p: { code: string; playerId: PlayerId; reaction: Reaction }) => void;
  /** The player finished an online game: their missions may have moved on (`completed` were just completed). */
  'missions:changed': (p: { completed: string[] }) => void;
}
