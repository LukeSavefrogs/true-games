/**
 * Copies players, results, single-player results, mission rewards, accounts and sessions from one database to
 * another (e.g. from the local SQLite file to Turso or PostgreSQL). The target database must be empty.
 *
 *   npm run db:copy -w server -- <from> <to>
 *
 * The addresses are like DATABASE_URL (file:…, libsql://…, postgres://…).
 * Turso tokens are passed with FROM_AUTH_TOKEN and TO_AUTH_TOKEN.
 */
import { count } from 'drizzle-orm';
import { connect } from '../db';

const [fromUrl, toUrl] = process.argv.slice(2);
if (!fromUrl || !toUrl) {
  console.error('Usage: npm run db:copy -w server -- <from> <to>');
  process.exit(1);
}

const from = connect(fromUrl, process.env.FROM_AUTH_TOKEN);
const to = connect(toUrl, process.env.TO_AUTH_TOKEN);
try {
  await to.migrate();
  const [already] = await to.db.select({ n: count() }).from(to.tables.results);
  if ((already?.n ?? 0) > 0) throw new Error('The target database already contains results: copy aborted.');

  const players = await from.db.select().from(from.tables.players);
  const results = await from.db
    .select({
      gameId: from.tables.results.gameId,
      playerId: from.tables.results.playerId,
      outcome: from.tables.results.outcome,
      points: from.tables.results.points,
      seconds: from.tables.results.seconds,
      playedAt: from.tables.results.playedAt,
      options: from.tables.results.options,
    })
    .from(from.tables.results)
    .orderBy(from.tables.results.id);

  for (let i = 0; i < players.length; i += 100) {
    await to.db
      .insert(to.tables.players)
      .values(players.slice(i, i + 100))
      .onConflictDoNothing();
  }
  for (let i = 0; i < results.length; i += 100) {
    await to.db.insert(to.tables.results).values(results.slice(i, i + 100));
  }
  const solo = await from.db.select().from(from.tables.soloResults);
  for (let i = 0; i < solo.length; i += 100) {
    await to.db
      .insert(to.tables.soloResults)
      .values(solo.slice(i, i + 100))
      .onConflictDoNothing();
  }
  // Past daily missions can't be evaluated again: their rewards must be copied.
  const rewards = await from.db.select().from(from.tables.missionRewards);
  for (let i = 0; i < rewards.length; i += 100) {
    await to.db
      .insert(to.tables.missionRewards)
      .values(rewards.slice(i, i + 100))
      .onConflictDoNothing();
  }
  // Accounts after players (same ids), sessions after accounts: foreign keys.
  const users = await from.db.select().from(from.tables.users);
  const sessions = await from.db.select().from(from.tables.sessions);
  for (let i = 0; i < users.length; i += 100) {
    await to.db
      .insert(to.tables.users)
      .values(users.slice(i, i + 100))
      .onConflictDoNothing();
  }
  for (let i = 0; i < sessions.length; i += 100) {
    await to.db
      .insert(to.tables.sessions)
      .values(sessions.slice(i, i + 100))
      .onConflictDoNothing();
  }
  console.log(
    `Copied ${players.length} players, ${results.length} results, ${solo.length} single-player results, ${rewards.length} mission rewards, ${users.length} accounts and ${sessions.length} sessions.`,
  );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await from.close();
  await to.close();
}
