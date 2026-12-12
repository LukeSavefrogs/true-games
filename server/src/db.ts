import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { asc, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import { drizzle as drizzleLibsql, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate as migrateLibsql } from 'drizzle-orm/libsql/migrator';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { POINTS, type LeaderboardRow, type Outcome, type PlayerId, type PlayerStats, type StatLine } from '@veroplay/shared';
import * as pgSchema from './schema/pg';
import * as sqliteSchema from './schema/sqlite';

/**
 * Le anteprime delle pull request (Render imposta IS_PULL_REQUEST=true) usano
 * sempre un file SQLite temporaneo, anche se DATABASE_URL punta alla produzione.
 */
const PREVIEW_DB = 'file:/tmp/veroplay-preview.db';
const isPreview = process.env.IS_PULL_REQUEST === 'true';

const migrations = (dialect: 'sqlite' | 'pg') =>
  fileURLToPath(new URL(`../drizzle/${dialect}`, import.meta.url));

/**
 * Le query si scrivono una volta sola, con i tipi dello schema SQLite: il
 * costruttore di query di Drizzle è lo stesso per PostgreSQL, che usa le
 * tabelle gemelle di schema/pg.ts (verificate uguali da `db:check`).
 */
type Db = LibSQLDatabase<typeof sqliteSchema>;

export interface Connection {
  db: Db;
  tables: typeof sqliteSchema;
  /** Applica le migrazioni mancanti del dialetto giusto. */
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/**
 * Il database si sceglie con DATABASE_URL:
 * - `postgres://…` → PostgreSQL (es. Neon, Supabase)
 * - `libsql://…`   → Turso (token in DATABASE_AUTH_TOKEN)
 * - `file:…`       → file SQLite locale
 * Senza DATABASE_URL si usa il file DB_FILE (default data/veroplay.db).
 */
export function connect(
  url = isPreview ? PREVIEW_DB : process.env.DATABASE_URL || `file:${process.env.DB_FILE ?? 'data/veroplay.db'}`,
  authToken = isPreview ? undefined : process.env.DATABASE_AUTH_TOKEN,
): Connection {
  if (/^postgres(ql)?:\/\//.test(url)) {
    const pool = new pg.Pool({ connectionString: url, max: 5 });
    const db = drizzlePg(pool, { schema: pgSchema });
    return {
      db: db as unknown as Db,
      tables: pgSchema as unknown as typeof sqliteSchema,
      migrate: () => migratePg(db, { migrationsFolder: migrations('pg') }),
      close: () => pool.end(),
    };
  }
  if (url.startsWith('file:')) mkdirSync(dirname(url.slice('file:'.length)), { recursive: true });
  const client = createClient({ url, authToken: authToken || undefined });
  const db = drizzleLibsql(client, { schema: sqliteSchema });
  return {
    db,
    tables: sqliteSchema,
    migrate: () => migrateLibsql(db, { migrationsFolder: migrations('sqlite') }),
    close: async () => client.close(),
  };
}

const conn = connect();
const { db } = conn;
const { players, results } = conn.tables;

/** Data e ora UTC nel formato di SQLite (`YYYY-MM-DD HH:MM:SS`), uguale per tutti i database. */
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** Aggiorna il database con le migrazioni mancanti. Va chiamata prima di usarlo. */
export async function initDb() {
  if (isPreview) console.log('Anteprima: database temporaneo', PREVIEW_DB);
  await conn.migrate();
}

// Somme portabili: in PostgreSQL SUM restituisce bigint, che arriva come stringa.
const total = (expr: SQL) => sql<number>`COALESCE(SUM(${expr}), 0)`.mapWith(Number);
const stats = () => ({
  points: total(sql`${results.points}`),
  wins: total(sql`CASE WHEN ${results.outcome} = 'win' THEN 1 ELSE 0 END`),
  draws: total(sql`CASE WHEN ${results.outcome} = 'draw' THEN 1 ELSE 0 END`),
  losses: total(sql`CASE WHEN ${results.outcome} = 'loss' THEN 1 ELSE 0 END`),
});

export async function upsertPlayer(id: PlayerId, name: string) {
  await db
    .insert(players)
    .values({ id, name, createdAt: now() })
    .onConflictDoUpdate({ target: players.id, set: { name } });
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
  const playedAt = now();
  await db
    .insert(players)
    .values(outcomes.map(({ playerId, name }) => ({ id: playerId, name, createdAt: playedAt })))
    .onConflictDoNothing({ target: players.id });
  await db.insert(results).values(
    outcomes.map(({ playerId, outcome }) => ({ gameId, playerId, outcome, points: POINTS[outcome], playedAt })),
  );
}

export async function leaderboard(gameId: string | null, limit = 50): Promise<LeaderboardRow[]> {
  const s = stats();
  return db
    .select({ playerId: players.id, name: players.name, ...s })
    .from(results)
    .innerJoin(players, eq(players.id, results.playerId))
    .where(gameId === null ? undefined : eq(results.gameId, gameId))
    .groupBy(players.id, players.name)
    .orderBy(desc(s.points), desc(s.wins), asc(players.name))
    .limit(limit);
}

export async function playerStats(id: PlayerId): Promise<PlayerStats> {
  const [row] = await db.select(stats()).from(results).where(eq(results.playerId, id));
  const totals: StatLine = row ?? { points: 0, wins: 0, draws: 0, losses: 0 };

  let rank: number | null = null;
  if (totals.wins + totals.draws + totals.losses > 0) {
    const perPlayer = db
      .select({ pts: sql<number>`SUM(${results.points})`.as('pts') })
      .from(results)
      .groupBy(results.playerId)
      .as('t');
    const [better] = await db
      .select({ n: count() })
      .from(perPlayer)
      .where(sql`${perPlayer.pts} > ${totals.points}`);
    rank = (better?.n ?? 0) + 1;
  }

  const s = stats();
  const perGame = await db
    .select({ gameId: results.gameId, ...s })
    .from(results)
    .where(eq(results.playerId, id))
    .groupBy(results.gameId)
    .orderBy(desc(s.points));

  const recent = await db
    .select({ gameId: results.gameId, outcome: results.outcome, points: results.points, playedAt: results.playedAt })
    .from(results)
    .where(eq(results.playerId, id))
    .orderBy(desc(results.id))
    .limit(10);

  return { playerId: id, total: { ...totals, rank }, perGame, recent };
}
