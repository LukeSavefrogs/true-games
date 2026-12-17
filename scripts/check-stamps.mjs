#!/usr/bin/env node
// Warns (never fails) when a pull request adds or changes an ADDED_AT or
// ONLINE_SINCE date that is more than a few hours old: probably a placeholder
// to stamp again with `npm run stamp` right before merging.
// Usage: node scripts/check-stamps.mjs <base registry.ts> <head registry.ts>
import { readFileSync } from 'node:fs';

const MAX_AGE_HOURS = 6;
const [basePath, headPath] = process.argv.slice(2);

/** `table.game` → { at, line } for the dates of ADDED_AT and ONLINE_SINCE. */
function dates(src) {
  const out = new Map();
  let table = null;
  src.split('\n').forEach((text, i) => {
    const start = text.match(/^export const (ADDED_AT|ONLINE_SINCE)\b/);
    if (start) table = start[1];
    else if (text.startsWith('};')) table = null;
    const entry = table && text.match(/^\s+'?([\w$]+)'?: '([^']+)',/);
    if (entry) out.set(`${table}.${entry[1]}`, { at: entry[2], line: i + 1 });
  });
  return out;
}

const base = dates(readFileSync(basePath, 'utf8'));
const head = dates(readFileSync(headPath, 'utf8'));
let warnings = 0;
for (const [key, { at, line }] of head) {
  const before = base.get(key)?.at;
  if (before && Date.parse(before) === Date.parse(at)) continue; // same moment, e.g. only the format changed
  const hours = (Date.now() - Date.parse(at)) / 3_600_000;
  if (hours <= MAX_AGE_HOURS) continue;
  warnings++;
  const msg = `${key} is ${Math.floor(hours)} h old: run \`npm run stamp -- ${key.split('.')[1]}${key.startsWith('ONLINE') ? ' --online' : ''}\` right before merging.`;
  console.log(`::warning file=shared/src/registry.ts,line=${line},title=Game date to stamp::${msg}`);
}
console.log(warnings ? `${warnings} date(s) to stamp again before merging.` : 'Game dates: nothing to stamp.');
