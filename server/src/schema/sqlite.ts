import type { Lang } from '@veroplay/shared';
import { sql } from 'drizzle-orm';
import { check, index, uniqueIndex, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// SQLite and Turso schema. Must stay identical to ./pg.ts (same tables and
// columns): checked by `npm run db:check -w server`.

export const players = sqliteTable('players', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull(),
});

export const results = sqliteTable(
  'results',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    gameId: text('game_id').notNull(),
    playerId: text('player_id')
      .notNull()
      .references(() => players.id),
    outcome: text('outcome', { enum: ['win', 'draw', 'loss'] }).notNull(),
    points: integer('points').notNull(),
    /** How long the game lasted, for the play time. */
    seconds: integer('seconds').notNull().default(0),
    playedAt: text('played_at').notNull(),
  },
  (t) => [
    index('results_player').on(t.playerId),
    index('results_game').on(t.gameId),
    check('results_outcome', sql`${t.outcome} IN ('win', 'draw', 'loss')`),
  ],
);

/** Registered accounts. The id is the player id, so points follow the account. */
export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull(),
    /** Lowercase username, for case-insensitive uniqueness. */
    usernameKey: text('username_key').notNull(),
    /** Stored lowercase. */
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    /** Chosen avatar id (see shared/src/avatars.ts), null for the default. */
    avatar: text('avatar'),
    /** Equipped title and avatar frame ids (see shared/src/rewards.ts), null for none. */
    title: text('title'),
    frame: text('frame'),
    /** Language of the site (see shared/src/i18n.ts), null until chosen. */
    lang: text('lang').$type<Lang>(),
    /** Kinds of push notification turned off (see PUSH_KINDS), comma-separated; null for none. */
    pushOff: text('push_off'),
    createdAt: text('created_at').notNull(),
    /** When the email was confirmed, null until then. */
    emailVerifiedAt: text('email_verified_at'),
  },
  (t) => [uniqueIndex('users_username').on(t.usernameKey), uniqueIndex('users_email').on(t.email)],
);

/** Logged-in devices: SHA-256 of the browser token -> account. */
export const sessions = sqliteTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('sessions_user').on(t.userId)],
);

/** Pending password resets: SHA-256 of the emailed token -> account, until it expires or is used. */
export const passwordResets = sqliteTable(
  'password_resets',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('password_resets_user').on(t.userId)],
);

/** Pending email confirmations: SHA-256 of the emailed token -> account and the address to confirm. */
export const emailVerifications = sqliteTable(
  'email_verifications',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    email: text('email').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('email_verifications_user').on(t.userId)],
);

/**
 * Games starred by a player (guest or account), pinned at the top of the
 * catalog. No foreign key: a guest can star a game before playing online.
 */
export const favorites = sqliteTable(
  'favorites',
  {
    playerId: text('player_id').notNull(),
    gameId: text('game_id').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.gameId] })],
);

/**
 * Completed missions (see shared/src/missions.ts), one row each: the ledger
 * of their bonus points, added to the player's total.
 */
export const missionRewards = sqliteTable(
  'mission_rewards',
  {
    playerId: text('player_id')
      .notNull()
      .references(() => players.id),
    /** Mission id; daily ones carry their day (`daily:YYYY-MM-DD:…`). Other bonuses: `marathon:<uuid>`. */
    missionId: text('mission_id').notNull(),
    points: integer('points').notNull(),
    completedAt: text('completed_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.missionId] })],
);

/**
 * Finished single-player games, as reported by the client (see
 * shared/src/solo.ts): they count only for their missions. `id` is the
 * client's, so a result sent twice is saved once.
 */
export const soloResults = sqliteTable(
  'solo_results',
  {
    playerId: text('player_id')
      .notNull()
      .references(() => players.id),
    id: text('id').notNull(),
    gameId: text('game_id').notNull(),
    /** Difficulty or variant, if the game has any. */
    level: text('level'),
    won: integer('won', { mode: 'boolean' }).notNull(),
    score: integer('score').notNull(),
    /** Active play time. */
    seconds: integer('seconds').notNull(),
    playedAt: text('played_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.id] })],
);

/**
 * Games finished on the device against the CPU or with friends on the same
 * screen, as reported by the client: they only tell which games are played
 * most. `id` is the client's, so a game sent twice is saved once. No foreign
 * key: a guest can play before the server knows them as a player.
 */
export const localGames = sqliteTable(
  'local_games',
  {
    playerId: text('player_id').notNull(),
    id: text('id').notNull(),
    gameId: text('game_id').notNull(),
    mode: text('mode', { enum: ['cpu', 'local'] }).notNull(),
    playedAt: text('played_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.id] })],
);

/**
 * Friendships between accounts: a request from `requester` to `addressee`,
 * pending until the addressee accepts it (then it works both ways).
 */
export const friendships = sqliteTable(
  'friendships',
  {
    requesterId: text('requester_id')
      .notNull()
      .references(() => users.id),
    addresseeId: text('addressee_id')
      .notNull()
      .references(() => users.id),
    status: text('status', { enum: ['pending', 'accepted'] }).notNull(),
    /** Both ids, sorted: one row per couple, whoever asked first. */
    pairKey: text('pair_key').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.requesterId, t.addresseeId] }),
    uniqueIndex('friendships_pair').on(t.pairKey),
    index('friendships_addressee').on(t.addresseeId),
    check('friendships_status', sql`${t.status} IN ('pending', 'accepted')`),
  ],
);

/**
 * Every roll of online Farkle games, to check that the dice are fair
 * (`npm run db:dice -w server`). No foreign key: guests are saved as players
 * only when a game ends.
 */
export const diceRolls = sqliteTable('dice_rolls', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gameId: text('game_id').notNull(),
  playerId: text('player_id').notNull(),
  /** The faces, one digit each (e.g. `335566`). */
  dice: text('dice').notNull(),
  rolledAt: text('rolled_at').notNull(),
});

/**
 * Rooms saved by a server shutting down (e.g. a deploy), as JSON: the next
 * server restores them and deletes the rows.
 */
export const roomSnapshots = sqliteTable('room_snapshots', {
  code: text('code').primaryKey(),
  data: text('data').notNull(),
  savedAt: text('saved_at').notNull(),
});

/**
 * When this server first ran with each online game: daily missions ask to
 * play a game only from the day after it went live (see `dailyMissions`).
 */
export const gameReleases = sqliteTable('game_releases', {
  gameId: text('game_id').primaryKey(),
  liveAt: text('live_at').notNull(),
});

/**
 * Games already announced to the players with a push notification: a game
 * missing here at start is new in this release (see `announceNewGames`).
 */
export const gameAnnouncements = sqliteTable('game_announcements', {
  gameId: text('game_id').primaryKey(),
  /** When a server took it to send the notification (see ANNOUNCE_STALE_MS). */
  claimedAt: text('claimed_at').notNull(),
  /** When the notification went out; null while it's being sent. */
  sentAt: text('sent_at'),
});

/**
 * Devices that receive push notifications for an account: the browser's push
 * subscription (its address and encryption keys), see src/push.ts.
 */
export const pushSubscriptions = sqliteTable(
  'push_subscriptions',
  {
    endpoint: text('endpoint').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    /** SHA-256 of the session that subscribed: logging out stops its notifications. */
    sessionHash: text('session_hash').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('push_subscriptions_user').on(t.userId)],
);
