#!/usr/bin/env node
// Writes the current UTC time as a game's ADDED_AT (or ONLINE_SINCE with
// --online) in shared/src/registry.ts. Run it right before merging.
// Usage: npm run stamp -- <game-id> [--online]
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../shared/src/registry.ts', import.meta.url);
const args = process.argv.slice(2);
const online = args.includes('--online');
const id = args.find((a) => !a.startsWith('--'));
if (!id) {
  console.error('Usage: npm run stamp -- <game-id> [--online]');
  process.exit(1);
}

const table = online ? 'ONLINE_SINCE' : 'ADDED_AT';
const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const src = readFileSync(FILE, 'utf8');
const start = src.indexOf(`export const ${table}`);
const end = src.indexOf('\n};', start);
if (start < 0 || end < 0) throw new Error(`${table} not found in registry.ts`);

const key = /^[a-z_$][\w$]*$/i.test(id) ? id : `'${id}'`;
const line = new RegExp(`^  ${key.replace(/[$']/g, '\\$&')}: '[^']*',$`, 'm');
let body = src.slice(start, end);
body = line.test(body) ? body.replace(line, `  ${key}: '${now}',`) : `${body}\n  ${key}: '${now}',`;
writeFileSync(FILE, src.slice(0, start) + body + src.slice(end));
console.log(`${table}.${id} = ${now}`);
