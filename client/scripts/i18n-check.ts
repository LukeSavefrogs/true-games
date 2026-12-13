/*
 * Checks the translations: every Italian text passed to t(), tn() or msg()
 * (in client, shared and server) needs a translation in every language of
 * src/i18n/locales, with the same {placeholders}. Unused translations are
 * only reported.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Catalog, TargetLang } from '../src/i18n/types';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCES = ['client/src', 'shared/src', 'server/src'];
const LOCALES = join(root, 'client/src/i18n/locales');

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.tsx?$/.test(name) && !path.startsWith(LOCALES)) yield path;
  }
}

const LIT = String.raw`('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\x60(?:[^\x60\\$]|\\.)*\x60)`;
const PATTERNS = [
  new RegExp(String.raw`\b(?:t|msg)\(\s*${LIT}`, 'g'),
  new RegExp(String.raw`\btn\([^,()]+(?:\([^()]*\))?[^,()]*,\s*${LIT},\s*${LIT}`, 'g'),
];
const unquote = (lit: string) => new Function(`return ${lit}`)() as string;

/** Italian texts -> where they are used. */
const used = new Map<string, string>();
for (const dir of SOURCES) {
  for (const file of files(join(root, dir))) {
    const code = readFileSync(file, 'utf8');
    for (const re of PATTERNS) {
      for (const m of code.matchAll(re)) {
        for (const lit of m.slice(1)) {
          if (!lit) continue;
          const text = unquote(lit);
          if (!used.has(text)) used.set(text, relative(root, file));
        }
      }
    }
  }
}

const dicts: Partial<Record<TargetLang, Record<string, string>>> = {};
for (const name of readdirSync(LOCALES)) {
  const catalog = (await import(pathToFileURL(join(LOCALES, name)).href)).default as Catalog;
  for (const [lang, entries] of Object.entries(catalog) as [TargetLang, Record<string, string>][]) {
    for (const key of Object.keys(entries)) {
      if (dicts[lang]?.[key] !== undefined) console.warn(`${lang}: "${key}" translated twice (${name})`);
    }
    Object.assign((dicts[lang] ??= {}), entries);
  }
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
let errors = 0;
for (const [lang, dict] of Object.entries(dicts)) {
  for (const [text, where] of used) {
    const tr = dict[text];
    if (tr === undefined) {
      console.error(`${lang}: missing "${text}" (${where})`);
      errors++;
    } else if (placeholders(tr) !== placeholders(text)) {
      console.error(`${lang}: placeholders differ in "${text}" -> "${tr}"`);
      errors++;
    }
  }
  for (const key of Object.keys(dict)) if (!used.has(key)) console.warn(`${lang}: unused "${key}"`);
}

if (errors) {
  console.error(`\n${errors} translation problems`);
  process.exit(1);
}
console.log(`Translations OK: ${used.size} texts in ${Object.keys(dicts).join(', ')}`);
