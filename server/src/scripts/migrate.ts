/**
 * Applica le migrazioni mancanti al database indicato da DATABASE_URL (o
 * DB_FILE). Il server lo fa già da solo all'avvio: serve per aggiornare un
 * database senza avviare il server.
 *
 *   npm run db:migrate -w server
 */
import { connect } from '../db';

const conn = connect();
try {
  await conn.migrate();
  console.log('Database aggiornato.');
} finally {
  await conn.close();
}
