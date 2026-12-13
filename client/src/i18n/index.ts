import { DEFAULT_LANG, isLang, type Lang, type MsgParams } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import type { Catalog, TargetLang } from './types';

/*
 * Translations. Texts are written in Italian and wrapped in `t()`, which
 * looks them up in the chosen language (falling back to Italian). The
 * dictionaries are in ./locales, one file per area of the site; a missing
 * translation fails `npm run typecheck -w client` (scripts/i18n-check.ts).
 */

export type { Catalog } from './types';

/** Name of each language, in the language itself. */
export const LANG_NAMES: Record<Lang, string> = { it: 'Italiano', en: 'English', es: 'Español' };

/** Locale for dates, numbers and sorting. */
const LOCALES: Record<Lang, string> = { it: 'it-IT', en: 'en-GB', es: 'es-ES' };

const dicts = {} as Record<TargetLang, Record<string, string>>;
const catalogs = import.meta.glob<Catalog>('./locales/*.ts', { eager: true, import: 'default' });
for (const catalog of Object.values(catalogs)) {
  for (const [lang, entries] of Object.entries(catalog) as [TargetLang, Record<string, string>][]) {
    Object.assign((dicts[lang] ??= {}), entries);
  }
}

const KEY = 'veroplay:lang';

function stored(): Lang {
  const value = localStorage.getItem(KEY);
  return isLang(value) ? value : DEFAULT_LANG;
}

let lang: Lang = stored();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getLang = () => lang;

/** Changes the language of this browser (see also `setLanguage` in net/account). */
export function setLang(next: Lang) {
  localStorage.setItem(KEY, next);
  if (next === lang) return;
  lang = next;
  document.documentElement.lang = next;
  for (const l of listeners) l();
}

document.documentElement.lang = lang;

/** Current language; the component renders again when it changes. */
export const useLang = () => useSyncExternalStore(subscribe, getLang);

/** Translates an Italian text, filling its `{name}` placeholders. */
export function t(text: string, params?: MsgParams): string {
  const out = lang === 'it' ? text : (dicts[lang][text] ?? text);
  return params ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : out;
}

/** Translates the singular (`n` is 1) or plural text; `{n}` is the count. */
export const tn = (n: number, one: string, other: string, params?: MsgParams) =>
  t(n === 1 ? one : other, { n, ...params });

/** Translates an error from the server (`{ error, params }` of an Ack). */
export const tError = (res: { error: string; params?: MsgParams }) => t(res.error, res.params);

/** Locale of the current language, for `Intl` and `toLocale…String`. */
export const locale = () => LOCALES[lang];

/** Readable list of names: "A, B e C" / "A, B and C". */
export const listNames = (names: string[]) => new Intl.ListFormat(locale(), { type: 'conjunction' }).format(names);
