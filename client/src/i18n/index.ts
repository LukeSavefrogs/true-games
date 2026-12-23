import { i18n, type MessageDescriptor, type Messages } from '@lingui/core';
import { DEFAULT_LANG, isLang, type Lang, type MsgParams } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';

/*
 * Translations, with Lingui. Texts are written in Italian with the macros
 * of `@lingui/core/macro` (t`…`, plural(), msg`…`) or `<Trans>`; texts from
 * shared and server are plain Italian strings, translated with `tr()`.
 * `npm run i18n:extract -w client` updates the catalogs in ./locales, where
 * the English and Spanish translations go.
 */

export { i18n };

/** Name of each language, in the language itself. */
export const LANG_NAMES: Record<Lang, string> = { it: 'Italiano', en: 'English', es: 'Español' };

/** Locale for dates, numbers and sorting. */
const LOCALES: Record<Lang, string> = { it: 'it-IT', en: 'en-GB', es: 'es-ES' };

const catalogs = import.meta.glob<Messages>('./locales/*.po', { import: 'messages' });
const KEY = 'veroplay:lang';

/** Loads a language's catalog (once) and switches to it. */
async function activate(lang: Lang) {
  const messages = await catalogs[`./locales/${lang}.po`]();
  i18n.loadAndActivate({ locale: lang, messages });
  document.documentElement.lang = lang;
}

/** Starts with the language saved in this browser (Italian by default). */
export function initI18n() {
  const saved = localStorage.getItem(KEY);
  return activate(isLang(saved) ? saved : DEFAULT_LANG);
}

export const getLang = () => i18n.locale as Lang;

/** Changes the language of this browser (see also `setLanguage` in net/account). */
export async function setLang(next: Lang) {
  localStorage.setItem(KEY, next);
  if (next !== getLang()) await activate(next);
}

/** Current language; the component renders again when it changes. */
export const useLang = () => useSyncExternalStore((l) => i18n.on('change', l), getLang);

/**
 * Translates a text known only at run time: a `msg` descriptor, or an
 * Italian text from shared/server (marked there with `msg()`).
 */
export const tr = (text: string | MessageDescriptor, values?: MsgParams): string =>
  typeof text === 'string' ? i18n._(text, values) : i18n._({ ...text, values: { ...text.values, ...values } });

/** Translates an error from the server (`{ error, params }` of an Ack). */
export const tError = (res: { error: string; params?: MsgParams }) => tr(res.error, res.params);

/** Locale of the current language, for `Intl` and `toLocale…String`. */
export const locale = () => LOCALES[getLang()];

/** Readable list of names: "A, B e C" / "A, B and C". */
export const listNames = (names: string[]) => new Intl.ListFormat(locale(), { type: 'conjunction' }).format(names);

/** `YYYY-MM-DD HH:MM:SS` UTC -> "13 dicembre 2026". */
export function formatDate(utc: string) {
  return new Date(`${utc.replace(' ', 'T')}Z`).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
