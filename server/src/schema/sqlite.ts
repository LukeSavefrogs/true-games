import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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
    playedAt: text('played_at').notNull(),
  },
  (t) => [
    index('results_player').on(t.playerId),
    index('results_game').on(t.gameId),
    check('results_outcome', sql`${t.outcome} IN ('win', 'draw', 'loss')`),
  ],
);
