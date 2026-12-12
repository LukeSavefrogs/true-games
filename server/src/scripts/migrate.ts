/**
 * Gestione delle migrazioni del database indicato da DATABASE_URL (o DB_FILE).
 *
 *   npm run db:migrate -w server               applica le migrazioni mancanti
 *   npm run db:migrate -w server -- status     elenca applicate e mancanti
 *   npm run db:migrate -w server -- down       annulla l'ultima migrazione
 *   npm run db:migrate -w server -- new <nome> crea una nuova migrazione vuota
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { connect } from '../db';
import { migrateToLatest, migrator, MIGRATIONS_DIR } from '../migrate';

const [command = 'latest', name] = process.argv.slice(2);

if (command === 'new') {
  if (!name || !/^[a-z0-9_]+$/.test(name)) {
    console.error('Uso: npm run db:migrate -w server -- new <nome_in_snake_case>');
    process.exit(1);
  }
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
  const file = path.join(MIGRATIONS_DIR, `${stamp}_${name}.ts`);
  writeFileSync(
    file,
    `import type { Kysely } from 'kysely';

// Scrivi le modifiche in modo che funzionino sia con SQLite/Turso sia con
// PostgreSQL (vedi isPostgres in ../migrate per i casi che differiscono).
export async function up(db: Kysely<any>) {
}

// Annulla esattamente quello che fa up.
export async function down(db: Kysely<any>) {
}
`,
  );
  console.log(`Creata ${path.relative(process.cwd(), file)}`);
  process.exit(0);
}

const { db } = connect();
try {
  if (command === 'latest') {
    await migrateToLatest(db);
    console.log('Database aggiornato.');
  } else if (command === 'down') {
    const { error, results = [] } = await migrator(db).migrateDown();
    for (const r of results) console.log(`Migrazione ${r.migrationName}: ${r.status === 'Success' ? 'annullata' : r.status}`);
    if (error) throw error;
    if (results.length === 0) console.log('Nessuna migrazione da annullare.');
  } else if (command === 'status') {
    for (const m of await migrator(db).getMigrations()) {
      console.log(`${m.executedAt ? `applicata ${m.executedAt.toISOString()}` : 'mancante'.padEnd(32)}  ${m.name}`);
    }
  } else {
    console.error(`Comando sconosciuto: ${command} (usa latest, status, down o new)`);
    process.exitCode = 1;
  }
} finally {
  await db.destroy();
}
