/**
 * Applies the pending migrations to the database given by DATABASE_URL (or
 * DB_FILE). The server already does it on startup: this updates a database
 * without starting the server.
 *
 *   npm run db:migrate -w server
 */
import { connect } from '../db';

const conn = connect();
try {
  await conn.migrate();
  console.log('Database updated.');
} finally {
  await conn.close();
}
