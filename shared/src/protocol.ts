import type { Lang, MsgParams } from './i18n';
import type { GameOptions, GameResult, PlayerId } from './game';
import type { Progress } from './avatars';
import type { MarathonLength } from './marathon';
import type { Bracket, TournamentSize } from './tournament';
import type { MissionStatus } from './missions';
import type { Reaction } from './reactions';
import type { Outcome } from './points';
import type { GameId, SoloGameId } from './registry';

export type Ack<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string; params?: MsgParams };

/**
 * Who can find an account: `public` anyone; `private` nobody finds its page or
 * its name in the search; `invisible` it is out of every ranking too.
 */
export const VISIBILITIES = ['public', 'private', 'invisible'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/**
 * The ones a player can pick. `invisible` waits for admins and moderators;
 * accounts that already have it keep it.
 */
export const VISIBILITY_CHOICES = ['public', 'private'] as const satisfies readonly Visibility[];

/** Registered account, as the client sees it. */
export interface Account {
  username: string;
  email: string;
  /** Chosen avatar id, null for the default (the initial). */
  avatar: string | null;
  /** Equipped title and avatar frame ids (see rewards.ts), null for none. */
  title: string | null;
  frame: string | null;
  /** Language of the site, null until chosen. */
  lang: Lang | null;
  visibility: Visibility;
  /** Registration date, `YYYY-MM-DD HH:MM:SS` UTC. */
  createdAt: string;
  /** Whether the email was confirmed with the link sent at registration. */
  emailVerified: boolean;
}

export interface PlayerInfo {
  id: PlayerId;
  name: string;
  /** Avatar id of accounts, null for guests and the default. */
  avatar: string | null;
  /** Equipped title and frame of accounts, null for guests and none. */
  title: string | null;
  frame: string | null;
  connected: boolean;
}

/** How a player looks in rooms: avatar, equipped title and frame. */
export type PlayerLook = Pick<PlayerInfo, 'avatar' | 'title' | 'frame'>;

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
  /** Team of each player (same order) in team games, null otherwise. */
  teams: number[] | null;
  /** Set in marathon rooms, where `gameId` is the game being played (or the next one). */
  marathon: MarathonView | null;
  /** Set in tournament rooms: the players wait and follow the bracket here, and play each match in its own room. */
  tournament: TournamentView | null;
  /** Set in the room of a tournament's match. */
  match: MatchView | null;
  /** After a game: players who asked for the rematch, which starts once all of them do. */
  rematch: PlayerId[];
  /** Players who left the room after the game, or during it once they were out (their names stay on the table). */
  gone: PlayerInfo[];
}

/** A marathon room: the games drafted, how they went and, at the end, who won. */
export interface MarathonView {
  length: MarathonLength;
  picks: GameId[];
  /** Rules of each game in `picks`, chosen by whoever picked it. */
  options: GameOptions[];
  /** Winner of each game played so far, null for a draw. */
  results: (PlayerId | null)[];
  /** Points each player earned in the marathon's games. */
  points: Record<PlayerId, number>;
  /** Set once the marathon is over: `bonus` goes to the winner, if any. */
  outcome: { winner: PlayerId | null; bonus: number } | null;
}

/** A tournament room: who entered, the bracket once it starts and, at the end, who won. */
export interface TournamentView {
  size: TournamentSize;
  /** Everyone who entered, also while they play their match elsewhere. */
  entrants: PlayerInfo[];
  /** Null until the host starts it. */
  bracket: Bracket | null;
  /** Set once the final is decided: `bonus` goes to the winner (0 for lightning games). */
  outcome: { winner: PlayerId; bonus: number } | null;
}

/** The room of a tournament's match: where it belongs in the bracket. */
export interface MatchView {
  /** Code of the tournament room, to go back to the bracket. */
  tournament: string;
  round: number;
  rounds: number;
  /** Draws played so far: the match is played again. */
  draws: number;
  /** Set once the match is decided (also without a game, if a player left). */
  winner: PlayerId | null;
  forfeit: boolean;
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
  title: string | null;
  frame: string | null;
  /** Level from the player's total points (all games, even in a game's ranking). */
  level: number;
}

/** The place an invisible player would have in a ranking: only they get it. */
export interface HiddenPlace {
  rank: number;
  points: number;
}

/** A player's best single-player game at one level (see SOLO_RULES' `record`). */
export interface RecordRow {
  playerId: PlayerId;
  name: string;
  avatar: string | null;
  title: string | null;
  frame: string | null;
  /** Level from the player's total points, as in LeaderboardRow (not the game's difficulty). */
  level: number;
  /** The best score, or the shortest time (seconds) to win. */
  value: number;
  /** When it was first reached: UTC, `YYYY-MM-DD HH:MM:SS`. */
  playedAt: string;
}

/** The current player's record, also a guest's; `rank` only for accounts. */
export interface MyRecord {
  value: number;
  playedAt: string;
  rank: number | null;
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

/** An account's public page (`/user/<username>`): what anyone can see, so no email, recent games or status. */
export interface PublicProfile extends UserCard {
  /** Equipped title and avatar frame ids, null for none. */
  title: string | null;
  frame: string | null;
  /** Registration date, `YYYY-MM-DD HH:MM:SS` UTC. */
  createdAt: string;
  total: PlayerStats['total'];
  perGame: PlayerStats['perGame'];
}

/** What a friend is doing: only confirmed friends can see it. */
/** `playing` is an online room in play; `playingLocal` a game on the device (it can still be invited); `unavailable` hides them both. */
export type Presence = 'online' | 'playing' | 'playingLocal' | 'unavailable' | 'offline';

/** A registered player, as shown in the friends page. */
export interface UserCard {
  id: PlayerId;
  name: string;
  avatar: string | null;
}

export interface Friend extends UserCard {
  status: Presence;
  /** The game they are in, while `status` is `playing` or `playingLocal`: null when unknown (e.g. between the games of a marathon). */
  gameId: GameId | SoloGameId | null;
  level: number;
  /** Gets push notifications: can be invited even when offline. */
  notifiable: boolean;
}

/** A search result: no status, only the relation with whoever searched. */
export interface UserHit extends UserCard {
  relation: 'none' | 'friend' | 'sent' | 'received';
}

export interface FriendsView {
  friends: Friend[];
  /** Requests received, waiting for an answer. */
  incoming: UserCard[];
  /** Requests sent, not answered yet. */
  outgoing: UserCard[];
}

/** A friend invites you to their room. */
export interface GameInvite {
  from: UserCard;
  gameId: GameId;
  /** A marathon room: `gameId` is not the game you will play. */
  marathon: boolean;
  /** A tournament room. Missing from older servers. */
  tournament?: boolean;
  code: string;
  /** Invited to play in their team (games in couples). */
  team: boolean;
}

/** How long before the same friend can be invited again (the first invite may have been missed). */
export const REINVITE_MS = 30 * 1000;

/** Kinds of push notification a player can turn on or off. */
export const PUSH_KINDS = ['invite', 'friend-request', 'friend-accepted', 'new-game'] as const;
export type PushKind = (typeof PUSH_KINDS)[number];

/** A push notification, as the service worker shows it (texts already translated). */
export interface PushMessage {
  title: string;
  body: string;
  /** Page opened by a tap on it. */
  url: string;
  /** Notifications with the same tag replace each other. */
  tag: string;
  /** Alerts again when it replaces a notification still shown (same tag). */
  renotify?: boolean;
}

/** A device's push subscription, as `PushSubscription.toJSON()` gives it. */
export interface PushSubscriptionJSON {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** A game finished on the device against the CPU or with friends on the same screen. */
export interface LocalGame {
  /** Random id made by the client: a game sent twice is saved once. */
  id: string;
  gameId: GameId;
  mode: 'cpu' | 'local';
}

/** Data used to order the home catalog. */
export interface CatalogPrefs {
  /** Starred games, oldest first. */
  favorites: string[];
  /** Games the player played, online or on the device, by game id. */
  plays: Record<string, number>;
  /** The same, for all the players together; null until the server has counted them. */
  allPlays: Record<string, number> | null;
}

export interface ClientToServer {
  /**
   * With `marathon`, a marathon room (`gameId` is ignored); `lang` is for
   * games with words. With `tournament`, a tournament room of `size` players.
   */
  'room:create': (
    p: {
      gameId: string;
      name: string;
      marathon?: { length: unknown; lang?: unknown };
      tournament?: { size: unknown };
    },
    ack: (r: Ack<{ code: string }>) => void,
  ) => void;
  'room:join': (p: { code: string; name: string }, ack: (r: Ack<{ code: string; you: PlayerId }>) => void) => void;
  /** Watches a room without taking a seat (spectator screen). */
  'room:watch': (p: { code: string }, ack: (r: Ack<{ code: string }>) => void) => void;
  /**
   * Leaves the room, either as a player or as a spectator. With its `code`, on
   * purpose: from any tab. Without, the player's seat in another tab is kept.
   */
  'room:leave': (p?: { code: string }) => void;
  /** Whether the player would lose something by giving up their seats: a game, a marathon or a tournament under way. */
  'room:stake': (ack: (r: Ack<{ atStake: boolean }>) => void) => void;
  /** The host changes the rule variants (not during the game). */
  'room:options': (p: { options: unknown }, ack: (r: Ack) => void) => void;
  /** The host hands the role over to another player in the room (not during the game). */
  'room:host': (p: { playerId: PlayerId }, ack: (r: Ack) => void) => void;
  'game:start': (ack: (r: Ack) => void) => void;
  /** After a game: asks for the rematch (`want`), or takes the request back. */
  'game:rematch': (p: { want: boolean }, ack: (r: Ack) => void) => void;
  /** Marathon rooms: adds a game to the queue, in your turn to pick. */
  'marathon:pick': (p: { gameId: string; options?: GameOptions }, ack: (r: Ack) => void) => void;
  /** Tournament rooms: the host changes the game, before the start (its rules go back to the standard ones). */
  'tournament:game': (p: { gameId: string }, ack: (r: Ack) => void) => void;
  /** Without `ack` for real-time games: the server doesn't reply. */
  'game:move': (move: unknown, ack?: (r: Ack) => void) => void;
  /** Sends an emoji or a preset phrase to the other players in the room. */
  'room:react': (p: { reaction: string }, ack: (r: Ack) => void) => void;
  /** With `friends`, only the player and their friends. */
  'stats:leaderboard': (
    p: { gameId: string | null; friends?: boolean },
    ack: (r: Ack<{ rows: LeaderboardRow[]; mine?: HiddenPlace | null }>) => void,
  ) => void;
  /**
   * Best single-player results of one game at one level (`level` null for
   * games without levels): accounts only, or with `friends` the player and
   * their friends; `mine` is the current player's, if any.
   */
  'stats:records': (
    p: { gameId: string; level: string | null; friends?: boolean },
    ack: (r: Ack<{ rows: RecordRow[]; mine: MyRecord | null }>) => void,
  ) => void;
  'stats:me': (ack: (r: Ack<{ stats: PlayerStats }>) => void) => void;
  /** Public page of an account, by username (any case); null if there is none. Guests can ask too. */
  /** `profile` is null if nobody has the username, or if `hidden`: its owner doesn't show the page. */
  'profile:get': (
    p: { username: string },
    ack: (r: Ack<{ profile: PublicProfile | null; hidden?: boolean }>) => void,
  ) => void;
  /** Today's daily missions and the long-term ones, with their progress. */
  'missions:me': (ack: (r: Ack<{ missions: MissionStatus[] }>) => void) => void;
  /**
   * Single-player games ended on the device (SoloResults, at most SOLO_BATCH);
   * `name` is the guest's. The reply lists the ids saved and the ones refused
   * (invalid, or more play time than the real time since the previous games).
   */
  'solo:finished': (
    p: { results: unknown[]; name?: string },
    ack: (r: Ack<{ saved: string[]; refused: string[] }>) => void,
  ) => void;
  /**
   * Games finished on the device against the CPU or on the same screen
   * (LocalGames, at most SOLO_BATCH), to know which are played most. The
   * reply lists the ids saved and the ones refused (invalid).
   */
  'local:finished': (p: { results: unknown[] }, ack: (r: Ack<{ saved: string[]; refused: string[] }>) => void) => void;
  'catalog:prefs': (ack: (r: Ack<{ prefs: CatalogPrefs }>) => void) => void;
  /** Stars or unstars a game for the current player. */
  'catalog:favorite': (p: { gameId: string; favorite: boolean }, ack: (r: Ack) => void) => void;
  'friends:list': (ack: (r: Ack<{ view: FriendsView }>) => void) => void;
  /** Registered players by username. */
  'friends:search': (p: { query: string }, ack: (r: Ack<{ users: UserHit[] }>) => void) => void;
  /** Asks for friendship (accepts it if they had asked you). */
  'friends:request': (p: { userId: string }, ack: (r: Ack) => void) => void;
  'friends:respond': (p: { userId: string; accept: boolean }, ack: (r: Ack) => void) => void;
  /** Removes a friend, or withdraws a request. */
  'friends:remove': (p: { userId: string }, ack: (r: Ack) => void) => void;
  /** Invites a friend to your room (online, or reachable by push notification); `team` to play as partners. */
  'friends:invite': (p: { userId: string; team?: boolean }, ack: (r: Ack) => void) => void;
  /** Turns down an invite to a room. */
  'friends:decline': (p: { code: string }) => void;
  /** Push notifications: the server's public key (null if they're off) and whether this device (`endpoint`) gets them. */
  'push:status': (
    p: { endpoint: string | null },
    ack: (r: Ack<{ publicKey: string | null; subscribed: boolean; off: PushKind[] }>) => void,
  ) => void;
  /** Turns one kind of notification on or off for the account (on every device); returns the kinds now off. */
  'push:kind': (p: { kind: PushKind; on: boolean }, ack: (r: Ack<{ off: PushKind[] }>) => void) => void;
  /** Turns on notifications of the account on this device. */
  'push:subscribe': (p: { subscription: PushSubscriptionJSON }, ack: (r: Ack) => void) => void;
  /** Turns them off on this device. */
  'push:unsubscribe': (p: { endpoint: string }, ack: (r: Ack) => void) => void;
  /** This tab started or stopped a game played on the device (CPU, alone, same screen): friends see you "in partita", and `gameId`. */
  'presence:local': (p: { playing: boolean; gameId: GameId | SoloGameId | null }) => void;
  /** "Unavailable" on or off, for all the player's tabs and devices, until the last one closes. */
  'presence:unavailable': (p: { unavailable: boolean }, ack: (r: Ack) => void) => void;
}

/** A game of the player left without a tab (`gameId` is null between the games of a marathon). */
export interface AwayGame {
  code: string;
  gameId: GameId | null;
}

export interface ServerToClient {
  'room:update': (room: RoomView) => void;
  /** A live change of the game on screen (e.g. of a drawing while it's made), for `follow` in TurnBasedGame. */
  'game:stream': (p: { code: string; change: unknown }) => void;
  /** The room no longer exists (all players have left). */
  'room:closed': (code: string) => void;
  /** The room player `id` (you) has a seat in, from any tab (null for none): on connecting and whenever it changes. */
  'room:seat': (seat: { id: PlayerId; code: string | null }) => void;
  /** The player has a game to go back to, or no longer has one (null). */
  'game:away': (game: AwayGame | null) => void;
  /** Friends or requests changed: reload the list. */
  'friends:changed': () => void;
  /** A friend went online, offline, into or out of a game (online or on their device), or changed game. */
  'friends:presence': (p: { id: PlayerId } & Pick<Friend, 'status' | 'gameId'>) => void;
  /** You are "Unavailable" or not: changed on another tab or device, or already set when this one connected. */
  'presence:unavailable': (p: { unavailable: boolean }) => void;
  'friends:invited': (invite: GameInvite) => void;
  /** A friend turned down your invite. */
  'friends:declined': (p: { name: string }) => void;
  /** Your next tournament match is ready in room `code`. */
  'tournament:match': (p: { code: string; tournament: string }) => void;
  /** A player in the room sent a reaction. */
  'room:reaction': (p: { code: string; playerId: PlayerId; reaction: Reaction }) => void;
  /** The player finished a game (online or single-player): their missions may have moved on (`completed` were just completed). */
  'missions:changed': (p: { completed: string[] }) => void;
  /** You levelled up and now wear the title and frame just unlocked. */
  'rewards:equipped': (p: Pick<PlayerLook, 'title' | 'frame'>) => void;
  /** The connection was made as a guest because the database was down: the identity is checked again later. */
  'session:fallback': () => void;
  /** After a fallback, the token turned out to be a guest's indeed, or the checks are over: stay as you are. */
  'session:confirmed': () => void;
  /** After a fallback, the token turned out to be an account's: reconnect. */
  'session:stale': () => void;
  /** The account's password was reset: this device is logged out, continue as a new guest. */
  'session:revoked': () => void;
  /** The server is shutting down for an update: rooms are saved, reconnect to find them again. */
  'server:restarting': () => void;
}
