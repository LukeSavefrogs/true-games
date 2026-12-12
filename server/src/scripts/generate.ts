/**
 * Genera le migrazioni per SQLite/Turso e per PostgreSQL dalle modifiche agli
 * schemi in src/schema/, con lo stesso nome.
 *
 *   npm run db:generate -w server -- <nome_in_snake_case>
 */
import { execFileSync } from 'node:child_process';

const name = process.argv[2];
if (!name || !/^[a-z0-9_]+$/.test(name)) {
  console.error('Uso: npm run db:generate -w server -- <nome_in_snake_case>');
  process.exit(1);
}
for (const dialect of ['sqlite', 'pg']) {
  execFileSync('npx', ['drizzle-kit', 'generate', '--config', `drizzle.${dialect}.config.ts`, '--name', name], {
    stdio: 'inherit',
  });
}
