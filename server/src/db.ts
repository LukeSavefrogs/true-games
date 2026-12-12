import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { asc, count, desc, eq, or, sql, type SQL } from 'drizzle-orm';
import { drizzle as drizzleLibsql, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate as migrateLibsql } from 'drizzle-orm/libsql/migrator';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { POINTS, type Account, type LeaderboardRow, type Outcome, type PlayerId, type PlayerStats, type StatLine } from '@veroplay/shared';
import { isPreview } from './env';
import * as pgSchema from './schema/pg';
import * as sqliteSchema from './schema/sqlite';

/** Previews (ENVIRONMENT=preview) always use a temporary SQLite file, even if DATABASE_URL points to production. */
const PREVIEW_DB = 'file:/tmp/veroplay-preview.db';

const migrations = (dialect: 'sqlite' | 'pg') =>
  fileURLToPath(new URL(`../drizzle/${dialect}`, import.meta.url));

/**
 * Queries are written once, with the SQLite schema types: Drizzle's query
 * builder is the same for PostgreSQL, which uses the twin tables of
 * schema/pg.ts (checked to match by `db:check`).
 */
type Db = LibSQLDatabase<typeof sqliteSchema>;

export interface Connection {
  db: Db;
  tables: typeof sqliteSchema;
  /** Applies the pending migrations of the right dialect. */
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/**
 * The database is chosen with DATABASE_URL:
 * - `postgres://…` → PostgreSQL (e.g. Neon, Supabase)
 * - `libsql://…`   → Turso (token in DATABASE_AUTH_TOKEN)
 * - `file:…`       → local SQLite file
 * Without DATABASE_URL the DB_FILE file is used (default data/veroplay.db).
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
const { players, results, users, sessions } = conn.tables;

/** UTC date and time in SQLite format (`YYYY-MM-DD HH:MM:SS`), the same for all databases. */
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** Updates the database with the pending migrations. Must be called before using it. */
export async function initDb() {
  if (isPreview) console.log('Preview: temporary database', PREVIEW_DB);
  await conn.migrate();
}

// Portable sums: in PostgreSQL SUM returns bigint, which arrives as a string.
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
 * Records a game's results with a single INSERT (all or nothing).
 * First it makes sure the players exist: saving them when they joined the
 * room might not have finished yet.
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

// --- Accounts ---

export interface AccountRecord extends Account {
  id: string;
  passwordHash: string;
}

/** Account logged in with this token hash, if any. */
export async function sessionUser(tokenHash: string): Promise<string | null> {
  const [row] = await db.select({ userId: sessions.userId }).from(sessions).where(eq(sessions.tokenHash, tokenHash));
  return row?.userId ?? null;
}

export async function accountById(id: string): Promise<Account | null> {
  const [row] = await db.select({ username: users.username, email: users.email }).from(users).where(eq(users.id, id));
  return row ?? null;
}

/** Looks an account up by username (any case) or email. */
export async function accountByLogin(login: string): Promise<AccountRecord | null> {
  const key = login.trim().toLowerCase();
  const [row] = await db
    .select({ id: users.id, username: users.username, email: users.email, passwordHash: users.passwordHash })
    .from(users)
    .where(or(eq(users.usernameKey, key), eq(users.email, key)));
  return row ?? null;
}

/** Which of username and email are already used by an account. */
export async function accountTaken(username: string, email: string) {
  const rows = await db
    .select({ usernameKey: users.usernameKey, email: users.email })
    .from(users)
    .where(or(eq(users.usernameKey, username.toLowerCase()), eq(users.email, email)));
  return {
    username: rows.some((r) => r.usernameKey === username.toLowerCase()),
    email: rows.some((r) => r.email === email),
  };
}

/** Creates the account and logs this device in. */
export async function createAccount(account: AccountRecord, tokenHash: string) {
  const createdAt = now();
  await db
    .insert(players)
    .values({ id: account.id, name: account.username, createdAt })
    .onConflictDoNothing({ target: players.id });
  await db.insert(users).values({
    id: account.id,
    username: account.username,
    usernameKey: account.username.toLowerCase(),
    email: account.email,
    passwordHash: account.passwordHash,
    createdAt,
  });
  await addSession(tokenHash, account.id);
}

export async function addSession(tokenHash: string, userId: string) {
  await db.insert(sessions).values({ tokenHash, userId, createdAt: now() });
}

export async function deleteSession(tokenHash: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}
