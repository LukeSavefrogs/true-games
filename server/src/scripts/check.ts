/**
 * Database schema checks, also run by `npm run typecheck`:
 * 1. the schemas in src/schema/ (SQLite, PostgreSQL, MySQL) have the same tables and columns;
 * 2. no migrations are missing: drizzle-kit finds no changes to generate.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { getTableConfig as mysqlConfig, type MySqlTable } from 'drizzle-orm/mysql-core';
import { getTableConfig as pgConfig, type PgTable } from 'drizzle-orm/pg-core';
import { getTableConfig as sqliteConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import * as mysqlSchema from '../schema/mysql';
import * as pgSchema from '../schema/pg';
import * as sqliteSchema from '../schema/sqlite';

const problems: string[] = [];

type Shape = Record<string, string>;
const shape = (cfg: { name: string; columns: { name: string; notNull: boolean; primary: boolean }[] }): Shape =>
  Object.fromEntries(cfg.columns.map((c) => [`${cfg.name}.${c.name}`, `${c.notNull ? 'not null' : 'null'}${c.primary ? ', pk' : ''}`]));

const sqliteShape: Shape = Object.assign({}, ...Object.values(sqliteSchema).map((t) => shape(sqliteConfig(t as SQLiteTable))));
const others: [string, Shape][] = [
  ['PostgreSQL', Object.assign({}, ...Object.values(pgSchema).map((t) => shape(pgConfig(t as PgTable))))],
  ['MySQL', Object.assign({}, ...Object.values(mysqlSchema).map((t) => shape(mysqlConfig(t as MySqlTable))))],
];
for (const [dialect, other] of others) {
  for (const key of new Set([...Object.keys(sqliteShape), ...Object.keys(other)])) {
    if (sqliteShape[key] !== other[key]) {
      problems.push(`Column ${key}: SQLite ${sqliteShape[key] ?? 'missing'}, ${dialect} ${other[key] ?? 'missing'}`);
    }
  }
}

// drizzle-kit generates into a copy of the migrations (it wants a relative path)
// and only its "No schema changes" message counts as in sync.
for (const dialect of ['sqlite', 'pg', 'mysql']) {
  const tmp = `.drizzle-check/${dialect}`;
  try {
    rmSync(tmp, { recursive: true, force: true });
    cpSync(`drizzle/${dialect}`, tmp, { recursive: true });
    let output: string;
    try {
      output = execFileSync('npx', ['drizzle-kit', 'generate', '--config', `drizzle.${dialect}.config.ts`], {
        env: { ...process.env, DRIZZLE_OUT: `./${tmp}` },
        stdio: 'pipe',
        encoding: 'utf8',
      });
    } catch (e) {
      output = String((e as { stdout?: string }).stdout ?? e);
    }
    if (!output.includes('No schema changes')) {
      problems.push(`Missing a migration for ${dialect}: run \`npm run db:generate -w server -- <name>\`.`);
    }
  } finally {
    rmSync('.drizzle-check', { recursive: true, force: true });
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Schema and migrations in sync.');
