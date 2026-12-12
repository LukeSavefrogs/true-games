import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, serial, text } from 'drizzle-orm/pg-core';

// Schema per PostgreSQL. Deve restare uguale a ./sqlite.ts (stesse tabelle e
// colonne): lo verifica `npm run db:check -w server`.

export const players = pgTable('players', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull(),
});

export const results = pgTable(
  'results',
  {
    id: serial('id').primaryKey(),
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
