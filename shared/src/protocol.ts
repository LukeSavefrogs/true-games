import type { GameResult, PlayerId } from './game';
import type { Outcome } from './points';
import type { GameId } from './registry';

export type Ack<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

export interface PlayerInfo {
  id: PlayerId;
  name: string;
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
  status: RoomStatus;
  state: unknown;
  result: GameResult | null;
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
}

export interface PlayerStats {
  playerId: PlayerId;
  total: StatLine & { rank: number | null };
  perGame: (StatLine & { gameId: string })[];
  recent: { gameId: string; outcome: Outcome; points: number; playedAt: string }[];
}

export interface ClientToServer {
  'room:create': (p: { gameId: string; name: string }, ack: (r: Ack<{ code: string }>) => void) => void;
  'room:join': (p: { code: string; name: string }, ack: (r: Ack<{ code: string; you: PlayerId }>) => void) => void;
  'room:leave': () => void;
  'game:start': (ack: (r: Ack) => void) => void;
  'game:move': (move: unknown, ack: (r: Ack) => void) => void;
  'stats:leaderboard': (p: { gameId: string | null }, ack: (r: Ack<{ rows: LeaderboardRow[] }>) => void) => void;
  'stats:me': (ack: (r: Ack<{ stats: PlayerStats }>) => void) => void;
}

export interface ServerToClient {
  'room:update': (room: RoomView) => void;
}
