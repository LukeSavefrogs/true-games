import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PostgresAdapter, type Kysely } from 'kysely';
import { FileMigrationProvider, Migrator } from 'kysely/migration';

/** Cartella delle migrazioni: un file per modifica, applicati in ordine di nome. */
export const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

export function migrator(db: Kysely<any>) {
  return new Migrator({
    db,
    provider: new FileMigrationProvider({ fs, path, migrationFolder: MIGRATIONS_DIR }),
  });
}

/** Porta il database all'ultima versione; lancia un errore se una migrazione fallisce. */
export async function migrateToLatest(db: Kysely<any>) {
  const { error, results = [] } = await migrator(db).migrateToLatest();
  for (const r of results) {
    console.log(`Migrazione ${r.migrationName}: ${r.status === 'Success' ? 'applicata' : r.status}`);
  }
  if (error) throw error;
}

/** Vero se il database è PostgreSQL: serve alle migrazioni per i pochi tipi che cambiano. */
export const isPostgres = (db: Kysely<any>) => db.getExecutor().adapter instanceof PostgresAdapter;
