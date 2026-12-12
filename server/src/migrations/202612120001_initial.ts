import { sql, type Kysely } from 'kysely';
import { isPostgres } from '../migrate';

// Tabelle iniziali. Con IF NOT EXISTS adotta anche i database creati prima
// delle migrazioni, senza toccare i dati.
export async function up(db: Kysely<any>) {
  const postgres = isPostgres(db);
  await db.schema
    .createTable('players')
    .ifNotExists()
    .addColumn('id', 'text', (c) => c.primaryKey())
    .addColumn('name', 'text', (c) => c.notNull())
    .addColumn('created_at', 'text', (c) => c.notNull())
    .execute();
  await db.schema
    .createTable('results')
    .ifNotExists()
    .addColumn('id', postgres ? 'serial' : 'integer', (c) => (postgres ? c.primaryKey() : c.primaryKey().autoIncrement()))
    .addColumn('game_id', 'text', (c) => c.notNull())
    .addColumn('player_id', 'text', (c) => c.notNull().references('players.id'))
    .addColumn('outcome', 'text', (c) => c.notNull().check(sql`outcome IN ('win', 'draw', 'loss')`))
    .addColumn('points', 'integer', (c) => c.notNull())
    .addColumn('played_at', 'text', (c) => c.notNull())
    .execute();
  await db.schema.createIndex('results_player').ifNotExists().on('results').column('player_id').execute();
  await db.schema.createIndex('results_game').ifNotExists().on('results').column('game_id').execute();
}

export async function down(db: Kysely<any>) {
  await db.schema.dropTable('results').ifExists().execute();
  await db.schema.dropTable('players').ifExists().execute();
}
