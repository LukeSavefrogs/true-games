import { sql } from 'drizzle-orm';
import { check, index, int, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';

// MySQL and MariaDB schema. Must stay identical to ./sqlite.ts and ./pg.ts
// (same tables and columns): checked by `npm run db:check -w server`.
// MySQL can't index TEXT columns, so text is VARCHAR with a fitting length.

export const players = mysqlTable('players', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 64 }).notNull(),
  createdAt: varchar('created_at', { length: 19 }).notNull(),
});

export const results = mysqlTable(
  'results',
  {
    id: int('id').autoincrement().primaryKey(),
    gameId: varchar('game_id', { length: 64 }).notNull(),
    playerId: varchar('player_id', { length: 64 })
      .notNull()
      .references(() => players.id),
    outcome: varchar('outcome', { length: 4, enum: ['win', 'draw', 'loss'] }).notNull(),
    points: int('points').notNull(),
    playedAt: varchar('played_at', { length: 19 }).notNull(),
  },
  (t) => [
    index('results_player').on(t.playerId),
    index('results_game').on(t.gameId),
    check('results_outcome', sql`${t.outcome} IN ('win', 'draw', 'loss')`),
  ],
);

/** Registered accounts. The id is the player id, so points follow the account. */
export const users = mysqlTable(
  'users',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    username: varchar('username', { length: 32 }).notNull(),
    /** Lowercase username, for case-insensitive uniqueness. */
    usernameKey: varchar('username_key', { length: 32 }).notNull(),
    /** Stored lowercase. */
    email: varchar('email', { length: 254 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    createdAt: varchar('created_at', { length: 19 }).notNull(),
  },
  (t) => [uniqueIndex('users_username').on(t.usernameKey), uniqueIndex('users_email').on(t.email)],
);

/** Logged-in devices: SHA-256 of the browser token -> account. */
export const sessions = mysqlTable(
  'sessions',
  {
    tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
    userId: varchar('user_id', { length: 64 })
      .notNull()
      .references(() => users.id),
    createdAt: varchar('created_at', { length: 19 }).notNull(),
  },
  (t) => [index('sessions_user').on(t.userId)],
);
