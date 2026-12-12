/**
 * Copia giocatori e risultati da un database a un altro (es. dal file SQLite
 * locale a Turso o PostgreSQL). Il database di destinazione deve essere vuoto.
 *
 *   npm run db:copy -w server -- <da> <a>
 *
 * Gli indirizzi sono come DATABASE_URL (file:…, libsql://…, postgres://…).
 * I token di Turso si passano con FROM_AUTH_TOKEN e TO_AUTH_TOKEN.
 */
import { connect } from '../db';
import { migrateToLatest } from '../migrate';

const [fromUrl, toUrl] = process.argv.slice(2);
if (!fromUrl || !toUrl) {
  console.error('Uso: npm run db:copy -w server -- <da> <a>');
  process.exit(1);
}

const from = connect(fromUrl, process.env.FROM_AUTH_TOKEN);
const to = connect(toUrl, process.env.TO_AUTH_TOKEN);
await migrateToLatest(to.db);

const already = await to.db.selectFrom('results').select((eb) => eb.fn.countAll<string | number>().as('n')).executeTakeFirst();
if (Number(already?.n ?? 0) > 0) {
  console.error('Il database di destinazione contiene già dei risultati: copia annullata.');
  process.exit(1);
}

const players = await from.db.selectFrom('players').selectAll().execute();
const results = await from.db.selectFrom('results').select(['game_id', 'player_id', 'outcome', 'points', 'played_at']).orderBy('id').execute();

for (let i = 0; i < players.length; i += 100) {
  await to.db
    .insertInto('players')
    .values(players.slice(i, i + 100))
    .onConflict((oc) => oc.column('id').doUpdateSet((eb) => ({ name: eb.ref('excluded.name') })))
    .execute();
}
for (let i = 0; i < results.length; i += 100) {
  await to.db.insertInto('results').values(results.slice(i, i + 100)).execute();
}

console.log(`Copiati ${players.length} giocatori e ${results.length} risultati.`);
await from.db.destroy();
await to.db.destroy();
