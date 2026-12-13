import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { asc, count, desc, eq, getTableColumns, or, sql, type SQL } from 'drizzle-orm';
import { drizzle as drizzleLibsql, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate as migrateLibsql } from 'drizzle-orm/libsql/migrator';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { drizzle as drizzleMysql } from 'drizzle-orm/mysql2';
import { migrate as migrateMysql } from 'drizzle-orm/mysql2/migrator';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import mysql from 'mysql2/promise';
import pg from 'pg';
import { POINTS, type Account, type LeaderboardRow, type Outcome, type PlayerId, type PlayerStats, type StatLine } from '@veroplay/shared';
import { isPreview } from './env';
import * as mysqlSchema from './schema/mysql';
import * as pgSchema from './schema/pg';
import * as sqliteSchema from './schema/sqlite';

/** Previews (ENVIRONMENT=preview) always use a temporary SQLite file, even if DATABASE_URL points to production. */
const PREVIEW_DB = 'file:/tmp/veroplay-preview.db';

type Dialect = 'sqlite' | 'pg' | 'mysql';

const migrations = (dialect: Dialect) =>
  fileURLToPath(new URL(`../drizzle/${dialect}`, import.meta.url));

/**
 * Queries are written once, with the SQLite schema types: Drizzle's query
 * builder is the same for PostgreSQL and MySQL, which use the twin tables of
 * schema/pg.ts and schema/mysql.ts (checked to match by `db:check`). The one
 * difference, upserts, goes through `upsert()` below.
 */
type Db = LibSQLDatabase<typeof sqliteSchema>;

export interface Connection {
  dialect: Dialect;
  db: Db;
  tables: typeof sqliteSchema;
  /** Applies the pending migrations of the right dialect. */
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/**
 * The database is chosen with DATABASE_URL:
 * - `postgres://…` → PostgreSQL (e.g. Neon, Supabase)
 * - `mysql://…` or `mariadb://…` → MySQL or MariaDB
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
      dialect: 'pg',
      db: db as unknown as Db,
      tables: pgSchema as unknown as typeof sqliteSchema,
      migrate: () => migratePg(db, { migrationsFolder: migrations('pg') }),
      close: () => pool.end(),
    };
  }
  if (/^(mysql|mariadb):\/\//.test(url)) {
    // MariaDB speaks the MySQL protocol: the same driver serves both.
    const pool = mysql.createPool({ uri: url.replace(/^mariadb:/, 'mysql:'), connectionLimit: 5 });
    const db = drizzleMysql(pool, { schema: mysqlSchema, mode: 'default' });
    return {
      dialect: 'mysql',
      db: db as unknown as Db,
      tables: mysqlSchema as unknown as typeof sqliteSchema,
      migrate: () => migrateMysql(db, { migrationsFolder: migrations('mysql') }),
      close: () => pool.end(),
    };
  }
  if (url.startsWith('file:')) mkdirSync(dirname(url.slice('file:'.length)), { recursive: true });
  const client = createClient({ url, authToken: authToken || undefined });
  const db = drizzleLibsql(client, { schema: sqliteSchema });
  return {
    dialect: 'sqlite',
    db,
    tables: sqliteSchema,
    migrate: () => migrateLibsql(db, { migrationsFolder: migrations('sqlite') }),
    close: async () => client.close(),
  };
}

/**
 * INSERT that updates `set` (or does nothing, without `set`) when the primary
 * key already exists: ON CONFLICT in SQLite and PostgreSQL, ON DUPLICATE KEY
 * in MySQL. `q` is the database or a transaction.
 */
export function upsert<T extends SQLiteTable>(
  dialect: Dialect,
  q: Pick<Db, 'insert'>,
  table: T,
  rows: T['$inferInsert'][],
  set?: Partial<T['$inferInsert']>,
) {
  const [keyName, key] = Object.entries(getTableColumns(table)).find(([, c]) => c.primary)!;
  const insert = q.insert(table).values(rows);
  if (dialect === 'mysql') {
    // Without `set`, a no-op update of the key stands in for "do nothing"
    // (unlike INSERT IGNORE, it doesn't hide other errors).
    const mysqlInsert = insert as unknown as { onDuplicateKeyUpdate(c: { set: object }): typeof insert };
    return mysqlInsert.onDuplicateKeyUpdate({ set: set ?? { [keyName]: sql`${key}` } });
  }
  return set ? insert.onConflictDoUpdate({ target: key, set }) : insert.onConflictDoNothing({ target: key });
}

const conn = connect();
const { db, dialect } = conn;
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
  await upsert(dialect, db, players, [{ id, name, createdAt: now() }], { name });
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
  await upsert(
    dialect,
    db,
    players,
    outcomes.map(({ playerId, name }) => ({ id: playerId, name, createdAt: playedAt })),
  );
  await db.insert(results).values(
    outcomes.map(({ playerId, outcome }) => ({ gameId, playerId, outcome, points: POINTS[outcome], playedAt })),
  );
}

/** Ranking of registered players only: guests' results are kept but not ranked. */
export async function leaderboard(gameId: string | null, limit = 50): Promise<LeaderboardRow[]> {
  const s = stats();
  return db
    .select({ playerId: users.id, name: users.username, ...s })
    .from(results)
    .innerJoin(users, eq(users.id, results.playerId))
    .where(gameId === null ? undefined : eq(results.gameId, gameId))
    .groupBy(users.id, users.username)
    .orderBy(desc(s.points), desc(s.wins), asc(users.username))
    .limit(limit);
}

export async function playerStats(id: PlayerId): Promise<PlayerStats> {
  const [row] = await db.select(stats()).from(results).where(eq(results.playerId, id));
  const totals: StatLine = row ?? { points: 0, wins: 0, draws: 0, losses: 0 };

  // Only registered players have a rank.
  let rank: number | null = null;
  if (totals.wins + totals.draws + totals.losses > 0 && (await accountById(id))) {
    const perPlayer = db
      .select({ pts: sql<number>`SUM(${results.points})`.as('pts') })
      .from(results)
      .innerJoin(users, eq(users.id, results.playerId))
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
  const [row] = await db
    .select({ username: users.username, email: users.email, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.id, id));
  return row ?? null;
}

/** Looks an account up by username (any case) or email. */
export async function accountByLogin(login: string): Promise<AccountRecord | null> {
  const key = login.trim().toLowerCase();
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      createdAt: users.createdAt,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(or(eq(users.usernameKey, key), eq(users.email, key)));
  return row ?? null;
}

/** True if `name` is an account's username (any case). */
export async function isUsername(name: string) {
  const [row] = await db.select({ id: users.id }).from(users).where(eq(users.usernameKey, name.trim().toLowerCase()));
  return !!row;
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
export async function createAccount(account: Omit<AccountRecord, 'createdAt'>, tokenHash: string): Promise<Account> {
  const createdAt = now();
  // All or nothing: a lost race on the username must not rename the guest.
  await db.transaction(async (tx) => {
    await upsert(dialect, tx, players, [{ id: account.id, name: account.username, createdAt }], {
      name: account.username,
    });
    await tx.insert(users).values({
      id: account.id,
      username: account.username,
      usernameKey: account.username.toLowerCase(),
      email: account.email,
      passwordHash: account.passwordHash,
      createdAt,
    });
    await tx.insert(sessions).values({ tokenHash, userId: account.id, createdAt });
  });
  return { username: account.username, email: account.email, createdAt };
}

/** Changes the username (also the player name shown in rooms and stats). */
export async function renameAccount(id: string, username: string) {
  await db.transaction(async (tx) => {
    await tx.update(users).set({ username, usernameKey: username.toLowerCase() }).where(eq(users.id, id));
    await tx.update(players).set({ name: username }).where(eq(players.id, id));
  });
}

export async function addSession(tokenHash: string, userId: string) {
  await db.insert(sessions).values({ tokenHash, userId, createdAt: now() });
}

export async function deleteSession(tokenHash: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}
