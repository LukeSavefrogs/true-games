import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { and, asc, count, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import { drizzle as drizzleLibsql, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate as migrateLibsql } from 'drizzle-orm/libsql/migrator';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import {
  dayOf,
  evaluateMissions,
  isDailyId,
  levelFor,
  type Account,
  type CatalogPrefs,
  type Lang,
  type LeaderboardRow,
  type MissionStatus,
  type Outcome,
  type PlayerId,
  type PlayerStats,
  type Progress,
  type StatLine,
} from '@veroplay/shared';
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
const { players, results, users, sessions, favorites, missionRewards } = conn.tables;

/** UTC date and time in SQLite format (`YYYY-MM-DD HH:MM:SS`), the same for all databases. */
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** Updates the database with the pending migrations. Must be called before using it. */
export async function initDb() {
  if (isPreview) console.log('Preview: temporary database', PREVIEW_DB);
  await conn.migrate();
}

// Portable sums: in PostgreSQL SUM returns bigint, which arrives as a string.
const total = (expr: SQL) => sql<number>`COALESCE(SUM(${expr}), 0)`.mapWith(Number);
/** Bonus points from missions, per player (a subquery to join). */
const bonusTable = () =>
  db
    .select({ playerId: missionRewards.playerId, bonus: sql<number>`SUM(${missionRewards.points})`.as('bonus') })
    .from(missionRewards)
    .groupBy(missionRewards.playerId)
    .as('bonus_t');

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
 * room might not have finished yet. Returns when it was played.
 */
export async function recordGame(
  gameId: string,
  outcomes: { playerId: PlayerId; name: string; outcome: Outcome; points: number }[],
  seconds: number,
) {
  const playedAt = now();
  if (outcomes.length === 0) return playedAt;
  await db
    .insert(players)
    .values(outcomes.map(({ playerId, name }) => ({ id: playerId, name, createdAt: playedAt })))
    .onConflictDoNothing({ target: players.id });
  await db.insert(results).values(
    outcomes.map(({ playerId, outcome, points }) => ({ gameId, playerId, outcome, points, seconds, playedAt })),
  );
  return playedAt;
}

/** Total points of some players: their games plus their missions' bonus. */
async function totalPoints(ids: PlayerId[]): Promise<Map<PlayerId, number>> {
  if (ids.length === 0) return new Map();
  const games = await db
    .select({ playerId: results.playerId, points: total(sql`${results.points}`) })
    .from(results)
    .where(inArray(results.playerId, ids))
    .groupBy(results.playerId);
  const bonus = await db
    .select({ playerId: missionRewards.playerId, points: total(sql`${missionRewards.points}`) })
    .from(missionRewards)
    .where(inArray(missionRewards.playerId, ids))
    .groupBy(missionRewards.playerId);
  const totals = new Map(games.map((r) => [r.playerId, r.points]));
  for (const r of bonus) totals.set(r.playerId, (totals.get(r.playerId) ?? 0) + r.points);
  return totals;
}

/** Ranking of registered players only: guests' results are kept but not ranked. */
/**
 * Ranking of registered players only: guests' results are kept but not ranked.
 * The overall one adds the missions' bonus; a game's one counts that game only.
 */
export async function leaderboard(gameId: string | null, limit = 50): Promise<LeaderboardRow[]> {
  const s = stats();
  const b = bonusTable();
  // One bonus row per player: MAX just takes it, without grouping by it.
  const points =
    gameId === null ? sql<number>`${s.points} + COALESCE(MAX(${b.bonus}), 0)`.mapWith(Number) : s.points;
  const rows = await db
    .select({ playerId: users.id, name: users.username, avatar: users.avatar, ...s, points })
    .from(results)
    .innerJoin(users, eq(users.id, results.playerId))
    .leftJoin(b, eq(b.playerId, users.id))
    .where(gameId === null ? undefined : eq(results.gameId, gameId))
    .groupBy(users.id, users.username, users.avatar)
    .orderBy(desc(points), desc(s.wins), asc(users.username))
    .limit(limit);

  // The level comes from all the player's points, also in a game's ranking.
  const totals = gameId === null ? new Map(rows.map((r) => [r.playerId, r.points])) : await totalPoints(rows.map((r) => r.playerId));
  return rows.map((r) => ({ ...r, level: levelFor(totals.get(r.playerId) ?? r.points) }));
}

export async function playerStats(id: PlayerId): Promise<PlayerStats> {
  const [row] = await db.select(stats()).from(results).where(eq(results.playerId, id));
  const [bonusRow] = await db
    .select({ points: total(sql`${missionRewards.points}`) })
    .from(missionRewards)
    .where(eq(missionRewards.playerId, id));
  const bonus = bonusRow?.points ?? 0;
  const totals: StatLine = row ? { ...row, points: row.points + bonus } : { points: bonus, wins: 0, draws: 0, losses: 0 };

  // Only registered players have a rank.
  let rank: number | null = null;
  if (totals.wins + totals.draws + totals.losses > 0 && (await accountById(id))) {
    const b = bonusTable();
    const perPlayer = db
      .select({ pts: sql<number>`SUM(${results.points}) + COALESCE(MAX(${b.bonus}), 0)`.as('pts') })
      .from(results)
      .innerJoin(users, eq(users.id, results.playerId))
      .leftJoin(b, eq(b.playerId, results.playerId))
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

  return { playerId: id, total: { ...totals, rank, bonus }, perGame, recent, progress: await playerProgress(id) };
}

/** Games, wins, play time and long-term missions: what unlocks avatars. */
export async function playerProgress(id: PlayerId): Promise<Progress> {
  const [row] = await db
    .select({
      games: count(),
      wins: total(sql`CASE WHEN ${results.outcome} = 'win' THEN 1 ELSE 0 END`),
      playSeconds: total(sql`${results.seconds}`),
    })
    .from(results)
    .where(eq(results.playerId, id));
  const done = await db
    .select({ missionId: missionRewards.missionId })
    .from(missionRewards)
    .where(eq(missionRewards.playerId, id));
  return {
    games: row?.games ?? 0,
    wins: row?.wins ?? 0,
    playSeconds: row?.playSeconds ?? 0,
    missions: done.map((r) => r.missionId).filter((m) => !isDailyId(m)),
  };
}

// --- Missions ---

/**
 * Evaluates the player's missions on `day` (UTC, `YYYY-MM-DD`) and records
 * the newly completed ones with their bonus. Returns all the missions and
 * the ids of the ones just completed.
 */
export async function syncMissions(id: PlayerId, day = dayOf(new Date())): Promise<{ missions: MissionStatus[]; completed: string[] }> {
  const records = await db
    .select({ gameId: results.gameId, outcome: results.outcome, seconds: results.seconds, playedAt: results.playedAt })
    .from(results)
    .where(eq(results.playerId, id));
  const ledger = await db
    .select({ missionId: missionRewards.missionId })
    .from(missionRewards)
    .where(eq(missionRewards.playerId, id));
  const recorded = new Set(ledger.map((r) => r.missionId));
  const today = `daily:${day}:`;
  const pastDailies = ledger.filter((r) => isDailyId(r.missionId) && !r.missionId.startsWith(today)).length;

  const missions = evaluateMissions(records, pastDailies, day);
  const fresh = missions.filter((m) => m.done && !recorded.has(m.id));
  if (fresh.length > 0) {
    const completedAt = now();
    await db
      .insert(missionRewards)
      .values(fresh.map((m) => ({ playerId: id, missionId: m.id, points: m.reward, completedAt })))
      // Another sync may have just recorded them: each is rewarded once.
      .onConflictDoNothing();
  }
  return { missions, completed: fresh.map((m) => m.id) };
}

// --- Catalog ---

/** Starred games and number of online games played per game, for the home catalog. */
export async function catalogPrefs(id: PlayerId): Promise<CatalogPrefs> {
  const starred = await db
    .select({ gameId: favorites.gameId })
    .from(favorites)
    .where(eq(favorites.playerId, id))
    .orderBy(asc(favorites.createdAt));
  const played = await db
    .select({ gameId: results.gameId, n: count() })
    .from(results)
    .where(eq(results.playerId, id))
    .groupBy(results.gameId);
  return {
    favorites: starred.map((r) => r.gameId),
    plays: Object.fromEntries(played.map((r) => [r.gameId, Number(r.n)])),
  };
}

export async function setFavorite(id: PlayerId, gameId: string, favorite: boolean) {
  if (favorite) {
    await db.insert(favorites).values({ playerId: id, gameId, createdAt: now() }).onConflictDoNothing();
  } else {
    await db.delete(favorites).where(and(eq(favorites.playerId, id), eq(favorites.gameId, gameId)));
  }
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
    .select({ username: users.username, email: users.email, avatar: users.avatar, lang: users.lang, createdAt: users.createdAt })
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
      avatar: users.avatar,
      lang: users.lang,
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
export async function createAccount(account: Omit<AccountRecord, 'avatar' | 'createdAt'>, tokenHash: string): Promise<Account> {
  const createdAt = now();
  // All or nothing: a lost race on the username must not rename the guest.
  await db.transaction(async (tx) => {
    await tx
      .insert(players)
      .values({ id: account.id, name: account.username, createdAt })
      .onConflictDoUpdate({ target: players.id, set: { name: account.username } });
    await tx.insert(users).values({
      id: account.id,
      username: account.username,
      usernameKey: account.username.toLowerCase(),
      email: account.email,
      passwordHash: account.passwordHash,
      lang: account.lang,
      createdAt,
    });
    await tx.insert(sessions).values({ tokenHash, userId: account.id, createdAt });
  });
  return { username: account.username, email: account.email, avatar: null, lang: account.lang, createdAt };
}

/** Changes the username (also the player name shown in rooms and stats). */
export async function renameAccount(id: string, username: string) {
  await db.transaction(async (tx) => {
    await tx.update(users).set({ username, usernameKey: username.toLowerCase() }).where(eq(users.id, id));
    await tx.update(players).set({ name: username }).where(eq(players.id, id));
  });
}

/** Saves the language of the site. */
export async function setLang(id: string, lang: Lang) {
  await db.update(users).set({ lang }).where(eq(users.id, id));
}

/** Equips an avatar (null for the default); the caller checks it is unlocked. */
export async function setAvatar(id: string, avatar: string | null) {
  await db.update(users).set({ avatar }).where(eq(users.id, id));
}

export async function addSession(tokenHash: string, userId: string) {
  await db.insert(sessions).values({ tokenHash, userId, createdAt: now() });
}

export async function deleteSession(tokenHash: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}
