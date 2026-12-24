import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { and, asc, count, desc, eq, inArray, isNull, like, ne, notInArray, or, sql, type SQL } from 'drizzle-orm';
import { drizzle as drizzleLibsql, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate as migrateLibsql } from 'drizzle-orm/libsql/migrator';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import {
  ADDED_AT,
  currentGameId,
  currentId,
  dayOf,
  evaluateMissions,
  fitSoloBudget,
  isDailyId,
  levelFor,
  msg,
  ONLINE_ADDED_AT,
  PUSH_KINDS,
  RENAMED_AVATARS,
  RENAMED_FRAMES,
  RENAMED_GAMES,
  RENAMED_TITLES,
  SOLO_MAX_SECONDS,
  SOLO_RULES,
  type Account,
  type CatalogPrefs,
  type GameOptions,
  type GameId,
  type HiddenPlace,
  type Lang,
  type LocalGame,
  type LeaderboardRow,
  type MyRecord,
  type MissionStatus,
  type Outcome,
  type PlayerId,
  type PlayerStats,
  type SoloResult,
  type Progress,
  type PublicProfile,
  type PushKind,
  type RecordRow,
  type SoloGameId,
  type SoloResultGameId,
  type StatLine,
  type UserCard,
  type UserHit,
  type Visibility,
} from '@veroplay/shared';
import { isPreview } from './env';
import { RENAMED_WORDS } from './legacy';
import { newGames, newReleases } from './releases';
import * as pgSchema from './schema/pg';
import * as sqliteSchema from './schema/sqlite';

/** Previews (ENVIRONMENT=preview) always use a temporary SQLite file, even if DATABASE_URL points to production. */
const PREVIEW_DB = 'file:/tmp/veroplay-preview.db';

const migrations = (dialect: 'sqlite' | 'pg') => fileURLToPath(new URL(`../drizzle/${dialect}`, import.meta.url));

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
    // An idle connection closed by the database (e.g. Neon suspending) must
    // not crash the server: the pool replaces it on the next query.
    pool.on('error', (e) => console.error('Idle database connection lost', e));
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
const {
  players,
  results,
  soloResults,
  localGames,
  users,
  sessions,
  favorites,
  friendships,
  missionRewards,
  roomSnapshots,
  gameReleases,
  gameAnnouncements,
  passwordResets,
  emailVerifications,
  pushSubscriptions,
} = conn.tables;

/** UTC date and time in SQLite format (`YYYY-MM-DD HH:MM:SS`), the same for all databases. */
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** Updates the database with the pending migrations. Must be called before using it. */
export async function initDb() {
  if (isPreview) console.log('Preview: temporary database', PREVIEW_DB);
  await conn.migrate();
  // Before the releases: a renamed game must not look like a new one.
  await renameSavedIds();
  await trackReleases();
}

const OLD_GAMES = Object.keys(RENAMED_GAMES);

/**
 * Brings the ids saved in the database to their current names (see
 * shared/src/legacy.ts). Not a migration: during a deploy the old server
 * still writes old ids after the new one started, so it runs again later;
 * with nothing to rename it changes nothing.
 */
export async function renameSavedIds() {
  await db.transaction(async (tx) => {
    for (const [old, gameId] of Object.entries(RENAMED_GAMES)) {
      await tx.update(results).set({ gameId }).where(eq(results.gameId, old));
      await tx.update(localGames).set({ gameId }).where(eq(localGames.gameId, old));
    }
    for (const [gameId, words] of Object.entries(RENAMED_WORDS)) {
      for (const [old, name] of Object.entries(words)) {
        await tx
          .update(results)
          .set({ options: sql`replace(${results.options}, ${`"${old}"`}, ${`"${name}"`})` })
          .where(and(eq(results.gameId, gameId), like(results.options, `%"${old}"%`)));
      }
    }
    for (const [column, renamed] of [
      ['avatar', RENAMED_AVATARS],
      ['title', RENAMED_TITLES],
      ['frame', RENAMED_FRAMES],
    ] as const) {
      const worn = await tx
        .selectDistinct({ id: users[column] })
        .from(users)
        .where(inArray(users[column], Object.keys(renamed)));
      for (const { id } of worn) {
        await tx
          .update(users)
          .set({ [column]: currentId(renamed, id) })
          .where(eq(users[column], id!));
      }
    }
    // The id is part of the key here, and the new one may be there already:
    // take the old rows out, then put back those that are missing.
    const stars = await tx.delete(favorites).where(inArray(favorites.gameId, OLD_GAMES)).returning();
    for (const r of stars) {
      await tx
        .insert(favorites)
        .values({ ...r, gameId: currentGameId(r.gameId) })
        .onConflictDoNothing();
    }
    const releases = await tx.delete(gameReleases).where(inArray(gameReleases.gameId, OLD_GAMES)).returning();
    for (const r of releases) {
      await tx
        .insert(gameReleases)
        .values({ ...r, gameId: currentGameId(r.gameId) })
        .onConflictDoNothing();
    }
    const announced = await tx
      .delete(gameAnnouncements)
      .where(inArray(gameAnnouncements.gameId, OLD_GAMES))
      .returning();
    for (const r of announced) {
      await tx
        .insert(gameAnnouncements)
        .values({ ...r, gameId: currentGameId(r.gameId) })
        .onConflictDoNothing();
    }
    // Missions about a game end with its id, e.g. `master-<game>` or `daily:<day>:play-<game>`.
    const missions = await tx
      .delete(missionRewards)
      .where(or(...OLD_GAMES.map((old) => like(missionRewards.missionId, `%-${old}`))))
      .returning();
    const renamedMissions = missions.map((r) => ({
      ...r,
      missionId: r.missionId.replace(/[^-]+$/, (old) => currentGameId(old)),
    }));
    for (let i = 0; i < renamedMissions.length; i += 100) {
      await tx
        .insert(missionRewards)
        .values(renamedMissions.slice(i, i + 100))
        .onConflictDoNothing();
    }
  });
}

/** When each online game went live on this server, for the daily missions. */
let liveAt: Partial<Record<GameId, string>> = ONLINE_ADDED_AT;

/**
 * Records the games running here for the first time and loads `liveAt`.
 * Rows of games no longer here are dropped, so a game rolled back and
 * released again counts from its new release.
 */
async function trackReleases() {
  const ids = Object.keys(ONLINE_ADDED_AT);
  await db.delete(gameReleases).where(notInArray(gameReleases.gameId, ids));
  const saved = await db.select().from(gameReleases);
  const fresh = newReleases(
    saved.map((r) => r.gameId),
    ONLINE_ADDED_AT,
    new Date().toISOString(),
  );
  if (fresh.length > 0) {
    await db.insert(gameReleases).values(fresh).onConflictDoNothing();
    if (saved.length > 0) console.log('New games live:', fresh.map((r) => r.gameId).join(', '));
  }
  // Read back what was stored: another server starting now may have won the insert.
  const stored = fresh.length > 0 ? await db.select().from(gameReleases) : saved;
  liveAt = { ...ONLINE_ADDED_AT, ...Object.fromEntries(stored.map((r) => [r.gameId, r.liveAt])) };
}

/**
 * A game claimed longer ago than this and still not sent belongs to a server
 * that stopped while sending: another server sends it again. The sender
 * renews its claim between batches (`renewClaim`).
 */
export const ANNOUNCE_STALE_MS = 10 * 60 * 1000;

/**
 * Claims the games to announce, oldest first: the new ones (recorded now) and
 * those whose sending stopped halfway. A game claimed by another server is
 * skipped, so two servers never send it together; `retryIn` says when to look
 * again if a claim may still turn stale.
 */
export async function claimNewGames(
  now = Date.now(),
): Promise<{ games: (GameId | SoloGameId)[]; retryIn: number | null }> {
  const saved = await db.select().from(gameAnnouncements);
  const claimedAt = new Date(now).toISOString();
  const mine = new Set<string>();
  const fresh = newGames(
    saved.map((r) => r.gameId),
    ADDED_AT,
  );
  if (fresh.length > 0) {
    const inserted = await db
      .insert(gameAnnouncements)
      .values(fresh.map((gameId) => ({ gameId, claimedAt })))
      .onConflictDoNothing()
      .returning({ gameId: gameAnnouncements.gameId });
    for (const r of inserted) mine.add(r.gameId);
  }
  let retryIn: number | null = null;
  for (const r of saved) {
    if (r.sentAt !== null || !(r.gameId in ADDED_AT)) continue;
    const age = now - Date.parse(r.claimedAt);
    if (age < ANNOUNCE_STALE_MS) {
      retryIn = Math.min(retryIn ?? ANNOUNCE_STALE_MS, ANNOUNCE_STALE_MS - age);
      continue;
    }
    // Taken only if nobody else took it since it was read.
    const taken = await db
      .update(gameAnnouncements)
      .set({ claimedAt })
      .where(
        and(
          eq(gameAnnouncements.gameId, r.gameId),
          eq(gameAnnouncements.claimedAt, r.claimedAt),
          isNull(gameAnnouncements.sentAt),
        ),
      )
      .returning({ gameId: gameAnnouncements.gameId });
    if (taken.length > 0) mine.add(r.gameId);
  }
  const games = newGames([], ADDED_AT).filter((g) => mine.has(g)) as (GameId | SoloGameId)[];
  return { games, retryIn };
}

/** Keeps the claim on games still being sent, so no other server takes them over. */
export async function renewClaim(games: readonly string[]) {
  if (games.length === 0) return;
  await db
    .update(gameAnnouncements)
    .set({ claimedAt: new Date().toISOString() })
    .where(and(inArray(gameAnnouncements.gameId, [...games]), isNull(gameAnnouncements.sentAt)));
}

/** Marks the games as announced, once their notification went out. */
export async function markAnnounced(games: readonly string[]) {
  if (games.length === 0) return;
  await db
    .update(gameAnnouncements)
    .set({ sentAt: new Date().toISOString() })
    .where(inArray(gameAnnouncements.gameId, [...games]));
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

/** Accounts shown in the rankings: all but the invisible ones. */
const inRankings = () => ne(users.visibility, 'invisible');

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

/** Rules of a saved game, from the JSON in `results.options` (null if missing or broken). */
function parseOptions(json: string | null): GameOptions | null {
  if (!json) return null;
  try {
    const value: unknown = JSON.parse(json);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as GameOptions) : null;
  } catch {
    return null;
  }
}

/**
 * Records a game's results and the rules it was played with, with a single
 * INSERT (all or nothing). First it makes sure the players exist: saving them when they joined the
 * room might not have finished yet. Returns when it was played.
 */
export async function recordGame(
  gameId: string,
  outcomes: { playerId: PlayerId; name: string; outcome: Outcome; points: number }[],
  seconds: number,
  options: GameOptions = {},
) {
  const playedAt = now();
  const rules = JSON.stringify(options);
  if (outcomes.length === 0) return playedAt;
  await db
    .insert(players)
    .values(outcomes.map(({ playerId, name }) => ({ id: playerId, name, createdAt: playedAt })))
    .onConflictDoNothing({ target: players.id });
  await db.insert(results).values(
    outcomes.map(({ playerId, outcome, points }) => ({
      gameId,
      playerId,
      outcome,
      points,
      seconds,
      playedAt,
      options: rules,
    })),
  );
  return playedAt;
}

/**
 * Records bonus points that aren't a mission's (e.g. a marathon won) in the
 * missions' ledger, so they add up the same way; `id` must be new (e.g.
 * `marathon:<uuid>`), it can't be a mission's.
 */
export async function recordBonus(playerId: PlayerId, name: string, id: string, points: number) {
  const completedAt = now();
  await db
    .insert(players)
    .values({ id: playerId, name, createdAt: completedAt })
    .onConflictDoNothing({ target: players.id });
  await db.insert(missionRewards).values({ playerId, missionId: id, points, completedAt }).onConflictDoNothing();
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

/**
 * Ranking of registered players only: guests' results are kept but not ranked.
 * The overall one adds the missions' bonus; a game's one counts that game only.
 * Invisible accounts are left out of all of them.
 * With `only`, just those accounts, also the ones without games (friends ranking).
 */
export async function leaderboard(gameId: string | null, limit = 50, only?: string[]): Promise<LeaderboardRow[]> {
  if (only?.length === 0) return [];
  const s = stats();
  const b = bonusTable();
  // One bonus row per player: MAX just takes it, without grouping by it.
  const points = gameId === null ? sql<number>`${s.points} + COALESCE(MAX(${b.bonus}), 0)`.mapWith(Number) : s.points;
  const rows = await db
    .select({
      playerId: users.id,
      name: users.username,
      avatar: users.avatar,
      title: users.title,
      frame: users.frame,
      ...s,
      points,
    })
    .from(results)
    .innerJoin(users, eq(users.id, results.playerId))
    .leftJoin(b, eq(b.playerId, users.id))
    .where(
      and(
        inRankings(),
        gameId === null ? undefined : eq(results.gameId, gameId),
        only ? inArray(users.id, only) : undefined,
      ),
    )
    .groupBy(users.id, users.username, users.avatar, users.title, users.frame)
    .orderBy(desc(points), desc(s.wins), asc(users.username))
    .limit(limit);
  if (only) {
    const ranked = new Set(rows.map((r) => r.playerId));
    const missing = only.filter((id) => !ranked.has(id));
    const unranked = missing.length
      ? await db
          .select({ id: users.id, name: users.username, avatar: users.avatar, title: users.title, frame: users.frame })
          .from(users)
          .where(and(inRankings(), inArray(users.id, missing)))
      : [];
    const rest = unranked
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((u) => ({
        playerId: u.id,
        name: u.name,
        avatar: u.avatar,
        title: u.title,
        frame: u.frame,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      }));
    rows.push(...rest.slice(0, Math.max(0, limit - rows.length)));
  }

  // The level comes from all the player's points, also in a game's ranking.
  const totals =
    gameId === null ? new Map(rows.map((r) => [r.playerId, r.points])) : await totalPoints(rows.map((r) => r.playerId));
  return rows.map((r) => ({ ...r, level: levelFor(totals.get(r.playerId) ?? r.points) }));
}

/**
 * Best single-player results of `gameId` at `level`, one per player: the
 * highest score or the shortest won game (SOLO_RULES' `record`), ties to
 * whoever got there first. Like the leaderboard, registered and not invisible players only,
 * or just `only`; `mine` is `me`'s record, also a guest's.
 */
export async function soloRecords(
  gameId: SoloResultGameId,
  level: string | null,
  me: PlayerId,
  limit = 50,
  only?: string[],
): Promise<{ rows: RecordRow[]; mine: MyRecord | null }> {
  const byScore = SOLO_RULES[gameId].record === 'score';
  const column = byScore ? soloResults.score : soloResults.seconds;
  const games = and(
    eq(soloResults.gameId, gameId),
    level === null ? sql`${soloResults.level} IS NULL` : eq(soloResults.level, level),
    // A score counts in any game; a time only in a won one.
    byScore ? undefined : eq(soloResults.won, true),
  );
  const pick = (expr: SQL) => (byScore ? sql<number>`MAX(${expr})` : sql<number>`MIN(${expr})`);
  const best = db
    .select({ playerId: soloResults.playerId, value: pick(sql`${column}`).as('value') })
    .from(soloResults)
    .where(games)
    .groupBy(soloResults.playerId)
    .as('best');
  const better = (value: number) => (byScore ? sql`${best.value} > ${value}` : sql`${best.value} < ${value}`);

  let rows: Omit<RecordRow, 'level'>[] = [];
  if (only?.length !== 0) {
    const firstAt = sql<string>`MIN(${soloResults.playedAt})`;
    rows = await db
      .select({
        playerId: users.id,
        name: users.username,
        avatar: users.avatar,
        title: users.title,
        frame: users.frame,
        value: best.value,
        playedAt: firstAt,
      })
      .from(best)
      .innerJoin(users, eq(users.id, best.playerId))
      // The games that reached the record, for when it was first reached.
      .innerJoin(soloResults, and(eq(soloResults.playerId, best.playerId), games, sql`${column} = ${best.value}`))
      .where(and(inRankings(), only ? inArray(users.id, only) : undefined))
      .groupBy(users.id, users.username, users.avatar, users.title, users.frame, sql`${best.value}`)
      .orderBy(byScore ? desc(best.value) : asc(best.value), asc(firstAt), asc(users.username))
      .limit(limit);
    rows = rows.map((r) => ({ ...r, value: Number(r.value) }));
  }

  const [own] = await db
    .select({ value: pick(sql`${column}`).mapWith(Number), playedAt: sql<string | null>`MIN(${soloResults.playedAt})` })
    .from(soloResults)
    .where(and(games, eq(soloResults.playerId, me)));
  let mine: MyRecord | null = null;
  if (own && own.value !== null && Number.isFinite(own.value)) {
    // When it was first reached, not the first game at this level.
    const [first] = await db
      .select({ at: sql<string>`MIN(${soloResults.playedAt})` })
      .from(soloResults)
      .where(and(games, eq(soloResults.playerId, me), eq(column, own.value)));
    let rank: number | null = null;
    if (await accountById(me)) {
      // Ties share the place; ranked among accounts, as the rows.
      const [ahead] = await db
        .select({ n: count() })
        .from(best)
        .innerJoin(users, eq(users.id, best.playerId))
        .where(and(inRankings(), better(own.value), only ? inArray(users.id, only) : undefined));
      rank = (ahead?.n ?? 0) + 1;
    }
    mine = { value: own.value, playedAt: first?.at ?? own.playedAt ?? '', rank };
  }

  const totals = await totalPoints(rows.map((r) => r.playerId));
  return { rows: rows.map((r) => ({ ...r, level: levelFor(totals.get(r.playerId) ?? 0) })), mine };
}

/**
 * Place in a ranking with these points, among the accounts shown there (ties
 * share it): an invisible player gets theirs without moving anyone.
 */
async function placeWith(points: number, gameId: string | null, only?: string[]): Promise<number> {
  const b = bonusTable();
  const pts =
    gameId === null
      ? sql<number>`SUM(${results.points}) + COALESCE(MAX(${b.bonus}), 0)`
      : sql<number>`SUM(${results.points})`;
  const perPlayer = db
    .select({ pts: pts.as('pts') })
    .from(results)
    .innerJoin(users, eq(users.id, results.playerId))
    .leftJoin(b, eq(b.playerId, results.playerId))
    .where(
      and(
        inRankings(),
        gameId === null ? undefined : eq(results.gameId, gameId),
        only ? inArray(users.id, only) : undefined,
      ),
    )
    .groupBy(results.playerId)
    .as('t');
  const [better] = await db.select({ n: count() }).from(perPlayer).where(sql`${perPlayer.pts} > ${points}`);
  return (better?.n ?? 0) + 1;
}

/**
 * Where `me` would be in `leaderboard(gameId, …, only)` if they weren't
 * invisible; null if they are in it already, or have no games there.
 */
export async function hiddenPlace(me: PlayerId, gameId: string | null, only?: string[]): Promise<HiddenPlace | null> {
  if ((await accountById(me))?.visibility !== 'invisible') return null;
  const [own] = await db
    .select({ games: count(), points: total(sql`${results.points}`) })
    .from(results)
    .where(and(eq(results.playerId, me), gameId === null ? undefined : eq(results.gameId, gameId)));
  if (!own?.games) return null;
  const points = gameId === null ? ((await totalPoints([me])).get(me) ?? 0) : own.points;
  return { points, rank: await placeWith(points, gameId, only) };
}

/** Stats of a player, for themselves or their public page: an invisible one has a `rank` too. */
export async function playerStats(id: PlayerId): Promise<PlayerStats> {
  const [row] = await db.select(stats()).from(results).where(eq(results.playerId, id));
  const [bonusRow] = await db
    .select({ points: total(sql`${missionRewards.points}`) })
    .from(missionRewards)
    .where(eq(missionRewards.playerId, id));
  const bonus = bonusRow?.points ?? 0;
  const totals: StatLine = row
    ? { ...row, points: row.points + bonus }
    : { points: bonus, wins: 0, draws: 0, losses: 0 };

  // Only registered players have a rank.
  let rank: number | null = null;
  if (totals.wins + totals.draws + totals.losses > 0 && (await accountById(id))) {
    rank = await placeWith(totals.points, null);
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

/**
 * What anyone can see of an account, by username (any case); null if there is
 * none, 'hidden' if it isn't public. `viewer` always sees their own.
 */
export async function publicProfile(username: string, viewer?: PlayerId): Promise<PublicProfile | 'hidden' | null> {
  const [row] = await db
    .select({
      visibility: users.visibility,
      id: users.id,
      name: users.username,
      avatar: users.avatar,
      title: users.title,
      frame: users.frame,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.usernameKey, username.trim().toLowerCase()));
  if (!row) return null;
  const { visibility, ...user } = row;
  if (visibility !== 'public' && user.id !== viewer) return 'hidden';
  const { total, perGame } = await playerStats(user.id);
  return { ...user, total, perGame };
}

/** Level from all the player's points, missions' bonus included. */
export async function playerLevel(id: PlayerId): Promise<number> {
  return levelFor((await totalPoints([id])).get(id) ?? 0);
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

/** Real time (seconds) granted to a player's first single-player games. */
const FIRST_SOLO_BUDGET = SOLO_MAX_SECONDS;
/** Clock drift and network delays allowed between two sends. */
const SOLO_SLACK = 60;

/**
 * Saves finished single-player games (once per id), first making sure the
 * player exists. Their play time can't add up to more than the real time
 * since the player's previous games reached the server: the ones beyond it
 * are refused. `added` is how many weren't saved before.
 */
export async function recordSolo(id: PlayerId, name: string, games: readonly SoloResult[]) {
  const playedAt = now();
  const [last] = await db
    .select({ at: sql<string | null>`MAX(${soloResults.playedAt})` })
    .from(soloResults)
    .where(eq(soloResults.playerId, id));
  const budget = last?.at
    ? (Date.parse(`${playedAt.replace(' ', 'T')}Z`) - Date.parse(`${last.at.replace(' ', 'T')}Z`)) / 1000
    : FIRST_SOLO_BUDGET;
  const { accepted, rejected } = fitSoloBudget(games, budget + SOLO_SLACK);
  let added = 0;
  if (accepted.length > 0) {
    await db.insert(players).values({ id, name, createdAt: playedAt }).onConflictDoNothing({ target: players.id });
    const rows = await db
      .insert(soloResults)
      .values(accepted.map((g) => ({ ...g, playerId: id, playedAt })))
      .onConflictDoNothing()
      .returning({ id: soloResults.id });
    added = rows.length;
  }
  return { saved: accepted.map((g) => g.id), refused: rejected.map((g) => g.id), added, playedAt };
}

/** Saves games finished on the device against the CPU or on the same screen (once per id). */
export async function recordLocal(id: PlayerId, games: readonly LocalGame[]) {
  if (games.length === 0) return;
  const playedAt = now();
  await db
    .insert(localGames)
    .values(games.map((g) => ({ ...g, playerId: id, playedAt })))
    .onConflictDoNothing();
}

/**
 * Evaluates the player's missions on `day` (UTC, `YYYY-MM-DD`) and records
 * the newly completed ones with their bonus. Returns all the missions and
 * the ids of the ones just completed.
 */
export async function syncMissions(
  id: PlayerId,
  day = dayOf(new Date()),
): Promise<{ missions: MissionStatus[]; completed: string[] }> {
  const rows = await db
    .select({
      gameId: results.gameId,
      outcome: results.outcome,
      seconds: results.seconds,
      playedAt: results.playedAt,
      options: results.options,
    })
    .from(results)
    .where(eq(results.playerId, id));
  const records = rows.map((r) => ({ ...r, options: parseOptions(r.options) }));
  const solo = await db
    .select({
      gameId: soloResults.gameId,
      level: soloResults.level,
      won: soloResults.won,
      score: soloResults.score,
      seconds: soloResults.seconds,
      playedAt: soloResults.playedAt,
    })
    .from(soloResults)
    .where(eq(soloResults.playerId, id));
  const ledger = await db
    .select({ missionId: missionRewards.missionId })
    .from(missionRewards)
    .where(eq(missionRewards.playerId, id));
  const recorded = new Set(ledger.map((r) => r.missionId));
  const today = `daily:${day}:`;
  const pastDailies = ledger.filter((r) => isDailyId(r.missionId) && !r.missionId.startsWith(today)).length;

  const missions = evaluateMissions(records, pastDailies, day, solo, liveAt);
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

// --- Friends ---

/** Accounts by id, as cards (missing ids are skipped). */
async function usersByIds(ids: string[]): Promise<UserCard[]> {
  if (ids.length === 0) return [];
  return db
    .select({ id: users.id, name: users.username, avatar: users.avatar })
    .from(users)
    .where(inArray(users.id, ids));
}

/** Key of a couple, the same whoever asked: at most one row per couple. */
const pairKey = (a: string, b: string) => [a, b].sort().join(' ');

/** The friendship row between two accounts, whoever asked. */
const between = (a: string, b: string) =>
  or(
    and(eq(friendships.requesterId, a), eq(friendships.addresseeId, b)),
    and(eq(friendships.requesterId, b), eq(friendships.addresseeId, a)),
  );

/** Friendships and requests of an account, sent or received. */
async function linksOf(id: string) {
  return db
    .select({ requesterId: friendships.requesterId, addresseeId: friendships.addresseeId, status: friendships.status })
    .from(friendships)
    .where(or(eq(friendships.requesterId, id), eq(friendships.addresseeId, id)));
}

/** Most friends and pending requests an account can have. */
export const MAX_FRIENDS = 200;

/** Ids of the confirmed friends. */
export async function friendIds(id: string): Promise<string[]> {
  const rows = await db
    .select({ requesterId: friendships.requesterId, addresseeId: friendships.addresseeId })
    .from(friendships)
    .where(
      and(eq(friendships.status, 'accepted'), or(eq(friendships.requesterId, id), eq(friendships.addresseeId, id))),
    );
  return [...new Set(rows.map((r) => (r.requesterId === id ? r.addresseeId : r.requesterId)))];
}

/** True if the two accounts are confirmed friends. */
export async function areFriends(a: string, b: string) {
  const [row] = await db
    .select({ status: friendships.status })
    .from(friendships)
    .where(and(between(a, b), eq(friendships.status, 'accepted')));
  return !!row;
}

/** Friends (with their level), requests received and requests sent, sorted by name. */
export async function friendLinks(id: string) {
  const links = await linksOf(id);
  const other = (l: (typeof links)[number]) => (l.requesterId === id ? l.addresseeId : l.requesterId);
  const cards = new Map((await usersByIds(links.map(other))).map((u) => [u.id, u]));
  const pick = (keep: (l: (typeof links)[number]) => boolean) =>
    links
      .filter(keep)
      .map((l) => cards.get(other(l)))
      .filter((u): u is UserCard => !!u)
      .sort((a, b) => a.name.localeCompare(b.name));
  const friends = pick((l) => l.status === 'accepted');
  const points = await totalPoints(friends.map((f) => f.id));
  return {
    friends: friends.map((f) => ({ ...f, level: levelFor(points.get(f.id) ?? 0) })),
    incoming: pick((l) => l.status === 'pending' && l.addresseeId === id),
    outgoing: pick((l) => l.status === 'pending' && l.requesterId === id),
  };
}

/** Public accounts whose username contains `query`, shortest first, with their relation to `me`. */
export async function searchUsers(me: string, query: string, limit = 10): Promise<UserHit[]> {
  const key = query.trim().toLowerCase();
  if (key.length < 2) return [];
  const pattern = `%${key.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select({ id: users.id, name: users.username, avatar: users.avatar })
    .from(users)
    .where(
      and(
        eq(users.visibility, 'public'),
        sql`${users.usernameKey} LIKE ${pattern} ESCAPE '\\'`,
        sql`${users.id} <> ${me}`,
      ),
    )
    .orderBy(sql`length(${users.usernameKey})`, asc(users.usernameKey))
    .limit(limit);
  const links = await linksOf(me);
  const relation = (id: string): UserHit['relation'] => {
    const l = links.find((x) => x.requesterId === id || x.addresseeId === id);
    if (!l) return 'none';
    if (l.status === 'accepted') return 'friend';
    return l.requesterId === me ? 'sent' : 'received';
  };
  return rows.map((r) => ({ ...r, relation: relation(r.id) }));
}

/**
 * `me` asks `other` for friendship. If `other` had already asked, the
 * friendship is confirmed instead. Returns an error for players, or the result.
 */
export async function requestFriend(me: string, other: string): Promise<{ error: string } | { accepted: boolean }> {
  if (me === other) return { error: msg('Non puoi aggiungere te stesso') };
  if (!(await accountById(other))) return { error: msg('Giocatore non trovato') };
  const links = await linksOf(me);
  const existing = links.find((l) => l.requesterId === other || l.addresseeId === other);
  if (existing?.status === 'accepted') return { error: msg('Siete già amici') };
  if (existing?.requesterId === me) return { error: msg('Richiesta già inviata') };
  if (existing) {
    await db.update(friendships).set({ status: 'accepted' }).where(between(me, other));
    return { accepted: true };
  }
  if (links.length >= MAX_FRIENDS) return { error: msg('Hai raggiunto il limite di amici') };
  // The unique couple key stops two crossed requests sent at the same time:
  // the second one isn't saved and, as both asked, confirms the friendship.
  const saved = await db
    .insert(friendships)
    .values({ requesterId: me, addresseeId: other, status: 'pending', pairKey: pairKey(me, other), createdAt: now() })
    .onConflictDoNothing()
    .returning({ requesterId: friendships.requesterId });
  if (saved.length > 0) return { accepted: false };
  await db.update(friendships).set({ status: 'accepted' }).where(between(me, other));
  return { accepted: true };
}

/** Accepts or refuses the request `other` sent to `me`; false if there was none. */
export async function respondFriend(me: string, other: string, accept: boolean): Promise<boolean> {
  const pending = and(
    eq(friendships.requesterId, other),
    eq(friendships.addresseeId, me),
    eq(friendships.status, 'pending'),
  );
  const [row] = await db.select({ status: friendships.status }).from(friendships).where(pending);
  if (!row) return false;
  if (accept) await db.update(friendships).set({ status: 'accepted' }).where(pending);
  else await db.delete(friendships).where(pending);
  return true;
}

/** Ends a friendship or withdraws a request, in either direction; false if there was none. */
export async function removeFriend(me: string, other: string): Promise<boolean> {
  const deleted = await db
    .delete(friendships)
    .where(between(me, other))
    .returning({ requesterId: friendships.requesterId });
  return deleted.length > 0;
}

// --- Catalog ---

/** How long everyone's play counts are reused: they scan every result, and only order the catalog. */
const PLAYS_TTL_MS = 5 * 60_000;
/** How long the catalog waits for the first count: favorites, and the app's loading screen, come first. */
const PLAYS_WAIT_MS = 1000;
let allPlays: Record<string, number> | null = null;
let countedAt = 0;
let counting: Promise<void> | null = null;

/** Times each game was played by `id`, or by anyone: online (one per player), alone, or on the device (one per game). */
async function countPlays(id?: PlayerId): Promise<Record<string, number>> {
  const tables = await Promise.all(
    [results, soloResults, localGames].map((table) =>
      db
        .select({ gameId: table.gameId, n: count() })
        .from(table)
        .where(id === undefined ? undefined : eq(table.playerId, id))
        .groupBy(table.gameId),
    ),
  );
  const counts: Record<string, number> = {};
  for (const r of tables.flat()) counts[r.gameId] = (counts[r.gameId] ?? 0) + Number(r.n);
  return counts;
}

/**
 * Everyone's `countPlays`. Once they're older than PLAYS_TTL_MS they are
 * counted again in the background: meanwhile, or if it fails, the last ones do.
 * Null if there are none yet.
 */
async function globalPlays(): Promise<Record<string, number> | null> {
  if (!allPlays || Date.now() - countedAt >= PLAYS_TTL_MS) {
    counting ??= countPlays()
      .then((counts) => {
        allPlays = counts;
        countedAt = Date.now();
      })
      .catch((e) => console.error("Counting everyone's games failed", e))
      .finally(() => void (counting = null));
    if (!allPlays) await Promise.race([counting, sleep(PLAYS_WAIT_MS, undefined, { ref: false })]);
  }
  return allPlays;
}

/** The player's starred games and play counts, and everyone's, for the home catalog. */
export async function catalogPrefs(id: PlayerId): Promise<CatalogPrefs> {
  const starred = await db
    .select({ gameId: favorites.gameId })
    .from(favorites)
    .where(eq(favorites.playerId, id))
    .orderBy(asc(favorites.createdAt));
  return {
    favorites: starred.map((r) => r.gameId),
    plays: await countPlays(id),
    allPlays: await globalPlays(),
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

/** Account columns, with the verification date turned into a flag. */
const accountColumns = {
  username: users.username,
  email: users.email,
  avatar: users.avatar,
  title: users.title,
  frame: users.frame,
  lang: users.lang,
  visibility: users.visibility,
  createdAt: users.createdAt,
  emailVerifiedAt: users.emailVerifiedAt,
};
const toAccount = <T extends { emailVerifiedAt: string | null }>({ emailVerifiedAt, ...rest }: T) => ({
  ...rest,
  emailVerified: emailVerifiedAt !== null,
});

export async function accountById(id: string): Promise<Account | null> {
  const [row] = await db.select(accountColumns).from(users).where(eq(users.id, id));
  return row ? toAccount(row) : null;
}

/** Usernames of the given ids that are accounts (guests are left out). */
export async function usernames(ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(inArray(users.id, [...ids]));
  return new Map(rows.map((r) => [r.id, r.username]));
}

/** Looks an account up by username (any case) or email. */
export async function accountByLogin(login: string): Promise<AccountRecord | null> {
  const key = login.trim().toLowerCase();
  const [row] = await db
    .select({ id: users.id, passwordHash: users.passwordHash, ...accountColumns })
    .from(users)
    .where(or(eq(users.usernameKey, key), eq(users.email, key)));
  return row ? toAccount(row) : null;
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
export async function createAccount(
  account: Omit<AccountRecord, 'avatar' | 'title' | 'frame' | 'visibility' | 'createdAt' | 'emailVerified'>,
  tokenHash: string,
): Promise<Account> {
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
  return {
    username: account.username,
    email: account.email,
    avatar: null,
    title: null,
    frame: null,
    lang: account.lang,
    visibility: 'public',
    createdAt,
    emailVerified: false,
  };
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

/** Saves who can find the account. */
export async function setVisibility(id: string, visibility: Visibility) {
  await db.update(users).set({ visibility }).where(eq(users.id, id));
}

/** Equips an avatar (null for the default); the caller checks it is unlocked. */
export async function setAvatar(id: string, avatar: string | null) {
  await db.update(users).set({ avatar }).where(eq(users.id, id));
}

/** Equips a title or a frame (null for none); the caller checks it is unlocked. */
export async function setReward(id: string, kind: 'title' | 'frame', reward: string | null) {
  await db
    .update(users)
    .set({ [kind]: reward })
    .where(eq(users.id, id));
}

export async function addSession(tokenHash: string, userId: string) {
  await db.insert(sessions).values({ tokenHash, userId, createdAt: now() });
}

export async function deleteSession(tokenHash: string) {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.sessionHash, tokenHash));
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

// --- Password resets ---

/** Stores a reset token for the account, replacing any earlier one. */
export async function addPasswordReset(tokenHash: string, userId: string, ttlMs: number) {
  const expiresAt = new Date(Date.now() + ttlMs).toISOString().replace('T', ' ').slice(0, 19);
  await db.transaction(async (tx) => {
    await tx.delete(passwordResets).where(eq(passwordResets.userId, userId));
    await tx.insert(passwordResets).values({ tokenHash, userId, expiresAt, createdAt: now() });
  });
}

/** Account of a reset token that is still valid. */
export async function passwordResetUser(tokenHash: string): Promise<string | null> {
  const [row] = await db
    .select({ userId: passwordResets.userId, expiresAt: passwordResets.expiresAt })
    .from(passwordResets)
    .where(eq(passwordResets.tokenHash, tokenHash));
  return row && row.expiresAt > now() ? row.userId : null;
}

/**
 * Sets a new password with a reset token, once: the token is used up and
 * every device logged in to the account is logged out, except the one given.
 * Returns the account, or null if the token is unknown or expired.
 */
export async function resetPassword(
  tokenHash: string,
  passwordHash: string,
  newSession: string,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .delete(passwordResets)
      .where(eq(passwordResets.tokenHash, tokenHash))
      .returning({ userId: passwordResets.userId, expiresAt: passwordResets.expiresAt });
    if (!row || row.expiresAt <= now()) return null;
    await tx.update(users).set({ passwordHash }).where(eq(users.id, row.userId));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, row.userId));
    await tx.delete(sessions).where(eq(sessions.userId, row.userId));
    await tx.insert(sessions).values({ tokenHash: newSession, userId: row.userId, createdAt: now() });
    return row.userId;
  });
}

/** Drops expired reset tokens. */
export async function cleanPasswordResets() {
  await db.delete(passwordResets).where(sql`${passwordResets.expiresAt} <= ${now()}`);
  await db.delete(emailVerifications).where(sql`${emailVerifications.expiresAt} <= ${now()}`);
}

// --- Email confirmation ---

/** Stores a confirmation token for the account's current email, replacing any earlier one. */
export async function addEmailVerification(tokenHash: string, userId: string, email: string, ttlMs: number) {
  const expiresAt = new Date(Date.now() + ttlMs).toISOString().replace('T', ' ').slice(0, 19);
  await db.transaction(async (tx) => {
    await tx.delete(emailVerifications).where(eq(emailVerifications.userId, userId));
    await tx.insert(emailVerifications).values({ tokenHash, userId, email, expiresAt, createdAt: now() });
  });
}

/**
 * Confirms the email with a token, once. Returns the account, or null if the
 * token is unknown, expired, or for an address the account no longer has.
 */
export async function verifyEmail(tokenHash: string): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx.delete(emailVerifications).where(eq(emailVerifications.tokenHash, tokenHash)).returning({
      userId: emailVerifications.userId,
      email: emailVerifications.email,
      expiresAt: emailVerifications.expiresAt,
    });
    if (!row || row.expiresAt <= now()) return null;
    const updated = await tx
      .update(users)
      .set({ emailVerifiedAt: now() })
      .where(and(eq(users.id, row.userId), eq(users.email, row.email)))
      .returning({ id: users.id });
    return updated.length ? row.userId : null;
  });
}

/** Rooms saved longer ago than this are left over from an old shutdown: not restored. */
const ROOM_SNAPSHOT_TTL_MS = 30 * 60_000;

/** Saves the rooms of a server shutting down, for the next one. */
export async function saveRooms(rooms: { code: string }[]) {
  if (rooms.length === 0) return;
  const savedAt = now();
  await db.transaction(async (tx) => {
    for (const room of rooms) {
      const data = JSON.stringify(room);
      await tx
        .insert(roomSnapshots)
        .values({ code: room.code, data, savedAt })
        .onConflictDoUpdate({ target: roomSnapshots.code, set: { data, savedAt } });
    }
  });
}

/**
 * Hands the saved rooms to `restore`, then deletes those it took (each is
 * restored only once) and those too old: a room refused for now stays, to
 * be tried again.
 */
export async function takeRooms(restore: (room: unknown) => boolean): Promise<{ restored: number; saved: number }> {
  const rows = await db.select().from(roomSnapshots);
  if (rows.length === 0) return { restored: 0, saved: 0 };
  const oldest = new Date(Date.now() - ROOM_SNAPSHOT_TTL_MS).toISOString().replace('T', ' ').slice(0, 19);
  const done = rows.filter((r) => {
    if (r.savedAt < oldest) return true;
    try {
      return restore(JSON.parse(r.data));
    } catch {
      return true;
    }
  });
  if (done.length > 0)
    await db.delete(roomSnapshots).where(
      inArray(
        roomSnapshots.code,
        done.map((r) => r.code),
      ),
    );
  return { restored: done.filter((r) => r.savedAt >= oldest).length, saved: rows.length };
}

// --- Push notifications ---

/** Devices per account that get notifications. */
export const MAX_PUSH_DEVICES = 10;

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/**
 * Saves a device's push subscription for an account. A browser keeps one
 * subscription: subscribing again (or with another account) replaces it.
 */
export async function addPushSubscription(userId: string, sessionHash: string, sub: PushTarget) {
  const row = { userId, sessionHash, p256dh: sub.p256dh, auth: sub.auth, createdAt: now() };
  await db
    .insert(pushSubscriptions)
    .values({ endpoint: sub.endpoint, ...row })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: row });
  // At most MAX_PUSH_DEVICES devices per account: the oldest ones stop.
  const devices = await db
    .select({ endpoint: pushSubscriptions.endpoint })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId))
    .orderBy(desc(pushSubscriptions.createdAt));
  const extra = devices.filter((d) => d.endpoint !== sub.endpoint).slice(MAX_PUSH_DEVICES - 1);
  if (extra.length > 0)
    await db.delete(pushSubscriptions).where(
      inArray(
        pushSubscriptions.endpoint,
        extra.map((r) => r.endpoint),
      ),
    );
}

/** Stops notifications to a device of this account; false if it wasn't subscribed. */
export async function removePushSubscription(userId: string, endpoint: string): Promise<boolean> {
  const deleted = await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, userId)))
    .returning({ endpoint: pushSubscriptions.endpoint });
  return deleted.length > 0;
}

/** Drops a subscription the push service no longer knows (expired or revoked). */
export async function dropPushSubscription(endpoint: string) {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

const parseOff = (value: string | null): PushKind[] =>
  (value ?? '').split(',').filter((k): k is PushKind => (PUSH_KINDS as readonly string[]).includes(k));

/** Kinds of notification the account turned off. */
export async function pushKindsOff(userId: string): Promise<PushKind[]> {
  const [user] = await db.select({ pushOff: users.pushOff }).from(users).where(eq(users.id, userId));
  return parseOff(user?.pushOff ?? null);
}

/**
 * Turns one kind on or off, keeping the others as stored (another device may
 * have just changed them); returns the kinds now off.
 */
export async function setPushKind(userId: string, kind: PushKind, on: boolean): Promise<PushKind[]> {
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ pushOff: users.pushOff }).from(users).where(eq(users.id, userId));
    const before = parseOff(user?.pushOff ?? null);
    const off = PUSH_KINDS.filter((k) => (k === kind ? !on : before.includes(k)));
    await tx
      .update(users)
      .set({ pushOff: off.length > 0 ? off.join(',') : null })
      .where(eq(users.id, userId));
    return off;
  });
}

/**
 * The devices of an account that receive this kind of notification (none if
 * the account turned it off), with its language.
 */
export async function pushTargets(
  userId: string,
  kind: PushKind,
): Promise<{ lang: Lang | null; targets: PushTarget[] }> {
  const [user] = await db.select({ lang: users.lang, pushOff: users.pushOff }).from(users).where(eq(users.id, userId));
  if (!user || parseOff(user.pushOff).includes(kind)) return { lang: null, targets: [] };
  const targets = await db
    .select({ endpoint: pushSubscriptions.endpoint, p256dh: pushSubscriptions.p256dh, auth: pushSubscriptions.auth })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
  return { lang: user.lang, targets };
}

/** Which of these accounts get this kind of notification on at least one device. */
export async function notifiable(ids: readonly string[], kind: PushKind): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .selectDistinct({ userId: pushSubscriptions.userId, pushOff: users.pushOff })
    .from(pushSubscriptions)
    .innerJoin(users, eq(users.id, pushSubscriptions.userId))
    .where(inArray(pushSubscriptions.userId, [...ids]));
  return new Set(rows.filter((r) => !parseOff(r.pushOff).includes(kind)).map((r) => r.userId));
}

/** Every account that gets this kind of notification on at least one device. */
export async function pushAudience(kind: PushKind): Promise<string[]> {
  const rows = await db
    .selectDistinct({ userId: pushSubscriptions.userId, pushOff: users.pushOff })
    .from(pushSubscriptions)
    .innerJoin(users, eq(users.id, pushSubscriptions.userId));
  return rows.filter((r) => !parseOff(r.pushOff).includes(kind)).map((r) => r.userId);
}

/** True if this device (endpoint) gets this account's notifications. */
export async function hasPushSubscription(userId: string, endpoint: string) {
  const [row] = await db
    .select({ endpoint: pushSubscriptions.endpoint })
    .from(pushSubscriptions)
    .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, userId)));
  return !!row;
}
