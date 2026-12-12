/**
 * Copia giocatori e risultati da un database a un altro (es. dal file SQLite
 * locale a Turso o PostgreSQL). Il database di destinazione deve essere vuoto.
 *
 *   npm run db:copy -w server -- <da> <a>
 *
 * Gli indirizzi sono come DATABASE_URL (file:…, libsql://…, postgres://…).
 * I token di Turso si passano con FROM_AUTH_TOKEN e TO_AUTH_TOKEN.
 */
import { count } from 'drizzle-orm';
import { connect } from '../db';

const [fromUrl, toUrl] = process.argv.slice(2);
if (!fromUrl || !toUrl) {
  console.error('Uso: npm run db:copy -w server -- <da> <a>');
  process.exit(1);
}

const from = connect(fromUrl, process.env.FROM_AUTH_TOKEN);
const to = connect(toUrl, process.env.TO_AUTH_TOKEN);
try {
  await to.migrate();
  const [already] = await to.db.select({ n: count() }).from(to.tables.results);
  if ((already?.n ?? 0) > 0) throw new Error('Il database di destinazione contiene già dei risultati: copia annullata.');

  const players = await from.db.select().from(from.tables.players);
  const results = await from.db
    .select({
      gameId: from.tables.results.gameId,
      playerId: from.tables.results.playerId,
      outcome: from.tables.results.outcome,
      points: from.tables.results.points,
      playedAt: from.tables.results.playedAt,
    })
    .from(from.tables.results)
    .orderBy(from.tables.results.id);

  for (let i = 0; i < players.length; i += 100) {
    await to.db.insert(to.tables.players).values(players.slice(i, i + 100)).onConflictDoNothing();
  }
  for (let i = 0; i < results.length; i += 100) {
    await to.db.insert(to.tables.results).values(results.slice(i, i + 100));
  }
  console.log(`Copiati ${players.length} giocatori e ${results.length} risultati.`);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await from.close();
  await to.close();
}
