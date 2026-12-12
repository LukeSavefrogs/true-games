/**
 * Controlli sullo schema del database, eseguiti anche da `npm run typecheck`:
 * 1. src/schema/sqlite.ts e src/schema/pg.ts hanno le stesse tabelle e colonne;
 * 2. non mancano migrazioni: drizzle-kit non trova modifiche da generare.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { getTableConfig as pgConfig, type PgTable } from 'drizzle-orm/pg-core';
import { getTableConfig as sqliteConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import * as pgSchema from '../schema/pg';
import * as sqliteSchema from '../schema/sqlite';

const problems: string[] = [];

type Shape = Record<string, string>;
const shape = (cfg: { name: string; columns: { name: string; notNull: boolean; primary: boolean }[] }): Shape =>
  Object.fromEntries(cfg.columns.map((c) => [`${cfg.name}.${c.name}`, `${c.notNull ? 'not null' : 'null'}${c.primary ? ', pk' : ''}`]));

const sqliteShape: Shape = Object.assign({}, ...Object.values(sqliteSchema).map((t) => shape(sqliteConfig(t as SQLiteTable))));
const pgShape: Shape = Object.assign({}, ...Object.values(pgSchema).map((t) => shape(pgConfig(t as PgTable))));
for (const key of new Set([...Object.keys(sqliteShape), ...Object.keys(pgShape)])) {
  if (sqliteShape[key] !== pgShape[key]) {
    problems.push(`Colonna ${key}: SQLite ${sqliteShape[key] ?? 'assente'}, PostgreSQL ${pgShape[key] ?? 'assente'}`);
  }
}

// drizzle-kit genera in una copia delle migrazioni (vuole un percorso relativo)
// e conta come allineato solo il suo messaggio "No schema changes".
for (const dialect of ['sqlite', 'pg']) {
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
      problems.push(`Manca una migrazione per ${dialect}: esegui \`npm run db:generate -w server -- <nome>\`.`);
    }
  } finally {
    rmSync('.drizzle-check', { recursive: true, force: true });
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Schema e migrazioni allineati.');
