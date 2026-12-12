import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createClient } from '@libsql/client';
import { Kysely, PostgresDialect, sql, type Generated } from 'kysely';
import pg from 'pg';
import { LibsqlDialect } from './libsql-dialect';
import { POINTS, type LeaderboardRow, type Outcome, type PlayerId, type PlayerStats, type StatLine } from '@veroplay/shared';

export interface Database {
  players: { id: string; name: string; created_at: string };
  results: {
    id: Generated<number>;
    game_id: string;
    player_id: string;
    outcome: Outcome;
    points: number;
    played_at: string;
  };
}

/**
 * Il database si sceglie con DATABASE_URL:
 * - `postgres://…` → PostgreSQL (es. Neon, Supabase)
 * - `libsql://…`   → Turso (token in DATABASE_AUTH_TOKEN)
 * - `file:…`       → file SQLite locale
 * Senza DATABASE_URL si usa il file DB_FILE (default data/veroplay.db).
 */
/**
 * Le anteprime delle pull request (Render imposta IS_PULL_REQUEST=true) usano
 * sempre un file SQLite temporaneo, anche se DATABASE_URL punta alla produzione.
 */
const PREVIEW_DB = 'file:/tmp/veroplay-preview.db';
const isPreview = process.env.IS_PULL_REQUEST === 'true';

function defaultUrl() {
  if (isPreview) return PREVIEW_DB;
  return process.env.DATABASE_URL || `file:${process.env.DB_FILE ?? 'data/veroplay.db'}`;
}

export function connect(
  url = defaultUrl(),
  authToken = isPreview ? undefined : process.env.DATABASE_AUTH_TOKEN,
): { db: Kysely<Database>; postgres: boolean } {
  if (/^postgres(ql)?:\/\//.test(url)) {
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    return { db: new Kysely<Database>({ dialect: new PostgresDialect({ pool }) }), postgres: true };
  }
  if (url.startsWith('file:')) mkdirSync(dirname(url.slice('file:'.length)), { recursive: true });
  const client = createClient({ url, authToken: authToken || undefined });
  return { db: new Kysely<Database>({ dialect: new LibsqlDialect(client) }), postgres: false };
}

const { db, postgres } = connect();

/** Data e ora UTC nel formato di SQLite (`YYYY-MM-DD HH:MM:SS`), uguale per tutti i database. */
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** Crea le tabelle se mancano. Va chiamata prima di usare il database. */
export async function initDb() {
  if (isPreview) console.log('Anteprima: database temporaneo', PREVIEW_DB);
  await createTables(db, postgres);
}

export async function createTables(db: Kysely<Database>, postgres: boolean) {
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

// Somme portabili (in PostgreSQL SUM restituisce bigint, che arriva come stringa).
const stats = {
  points: sql<string | number | null>`SUM(r.points)`.as('points'),
  wins: sql<string | number | null>`SUM(CASE WHEN r.outcome = 'win' THEN 1 ELSE 0 END)`.as('wins'),
  draws: sql<string | number | null>`SUM(CASE WHEN r.outcome = 'draw' THEN 1 ELSE 0 END)`.as('draws'),
  losses: sql<string | number | null>`SUM(CASE WHEN r.outcome = 'loss' THEN 1 ELSE 0 END)`.as('losses'),
};

function statLine(row: Partial<Record<keyof StatLine, string | number | null>> | undefined): StatLine {
  return {
    points: Number(row?.points ?? 0),
    wins: Number(row?.wins ?? 0),
    draws: Number(row?.draws ?? 0),
    losses: Number(row?.losses ?? 0),
  };
}

export async function upsertPlayer(id: PlayerId, name: string) {
  await db
    .insertInto('players')
    .values({ id, name, created_at: now() })
    .onConflict((oc) => oc.column('id').doUpdateSet({ name }))
    .execute();
}

/**
 * Registra i risultati di una partita con un solo INSERT (tutto o niente).
 * Prima si assicura che i giocatori esistano: il loro salvataggio all'ingresso
 * nella stanza potrebbe non essere ancora finito.
 */
export async function recordGame(
  gameId: string,
  outcomes: { playerId: PlayerId; name: string; outcome: Outcome }[],
) {
  if (outcomes.length === 0) return;
  const played_at = now();
  await db
    .insertInto('players')
    .values(outcomes.map(({ playerId, name }) => ({ id: playerId, name, created_at: played_at })))
    .onConflict((oc) => oc.column('id').doNothing())
    .execute();
  await db
    .insertInto('results')
    .values(outcomes.map(({ playerId, outcome }) => ({
      game_id: gameId,
      player_id: playerId,
      outcome,
      points: POINTS[outcome],
      played_at,
    })))
    .execute();
}

export async function leaderboard(gameId: string | null, limit = 50): Promise<LeaderboardRow[]> {
  let q = db
    .selectFrom('results as r')
    .innerJoin('players as p', 'p.id', 'r.player_id')
    .select(['p.id as playerId', 'p.name', stats.points, stats.wins, stats.draws, stats.losses])
    .groupBy(['p.id', 'p.name'])
    .orderBy('points', 'desc')
    .orderBy('wins', 'desc')
    .orderBy('p.name')
    .limit(limit);
  if (gameId !== null) q = q.where('r.game_id', '=', gameId);
  const rows = await q.execute();
  return rows.map((r) => ({ playerId: r.playerId, name: r.name, ...statLine(r) }));
}

export async function playerStats(id: PlayerId): Promise<PlayerStats> {
  const total = statLine(
    await db
      .selectFrom('results as r')
      .select([stats.points, stats.wins, stats.draws, stats.losses])
      .where('r.player_id', '=', id)
      .executeTakeFirst(),
  );

  let rank: number | null = null;
  if (total.wins + total.draws + total.losses > 0) {
    const better = await db
      .selectFrom(
        db.selectFrom('results').select(sql<number>`SUM(points)`.as('pts')).groupBy('player_id').as('t'),
      )
      .select(sql<string | number>`COUNT(*)`.as('n'))
      .where('t.pts', '>', total.points)
      .executeTakeFirst();
    rank = Number(better?.n ?? 0) + 1;
  }

  const perGame = await db
    .selectFrom('results as r')
    .select(['r.game_id as gameId', stats.points, stats.wins, stats.draws, stats.losses])
    .where('r.player_id', '=', id)
    .groupBy('r.game_id')
    .orderBy('points', 'desc')
    .execute();

  const recent = await db
    .selectFrom('results')
    .select(['game_id as gameId', 'outcome', 'points', 'played_at as playedAt'])
    .where('player_id', '=', id)
    .orderBy('id', 'desc')
    .limit(10)
    .execute();

  return {
    playerId: id,
    total: { ...total, rank },
    perGame: perGame.map((g) => ({ gameId: g.gameId, ...statLine(g) })),
    recent: recent.map((r) => ({ ...r, points: Number(r.points) })),
  };
}
