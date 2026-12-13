/**
 * Generates the SQLite/Turso, PostgreSQL and MySQL/MariaDB migrations from the changes to the
 * schemas in src/schema/, with the same name.
 *
 *   npm run db:generate -w server -- <name_in_snake_case>
 */
import { execFileSync } from 'node:child_process';

const name = process.argv[2];
if (!name || !/^[a-z0-9_]+$/.test(name)) {
  console.error('Usage: npm run db:generate -w server -- <name_in_snake_case>');
  process.exit(1);
}
for (const dialect of ['sqlite', 'pg', 'mysql']) {
  execFileSync('npx', ['drizzle-kit', 'generate', '--config', `drizzle.${dialect}.config.ts`, '--name', name], {
    stdio: 'inherit',
  });
}
