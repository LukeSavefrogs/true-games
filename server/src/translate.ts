import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setupI18n, type I18n } from '@lingui/core';
import { formatter } from '@lingui/format-po';
import { compileMessage } from '@lingui/message-utils/compileMessage';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';
import { DEFAULT_LANG, LANGS, SOURCE_LANG, type Lang, type MsgParams } from '@veroplay/shared';

/*
 * Texts the server shows outside the site (push notifications), translated
 * with the client's catalogs: the same .po files, read once at start. Texts
 * marked here with `msg()` have their own text as id; texts of the client
 * (e.g. game names) have Lingui's id made from the text.
 * The folder is found from src/ (development) and dist/ (bundle).
 */
const LOCALES = fileURLToPath(new URL('../../client/src/i18n/locales/', import.meta.url));

let catalogs: Promise<Record<Lang, I18n>> | null = null;

async function load(lang: Lang): Promise<I18n> {
  const po = formatter();
  const catalog = await po.parse(readFileSync(`${LOCALES}${lang}.po`, 'utf8'), {
    locale: lang,
    sourceLocale: SOURCE_LANG,
    filename: `${lang}.po`,
  });
  const messages = Object.fromEntries(
    Object.entries(catalog ?? {}).map(([id, m]) => [id, compileMessage(m.translation || m.message || id)]),
  );
  return setupI18n({ locale: lang, messages: { [lang]: messages } });
}

const i18ns = () =>
  (catalogs ??= Promise.all(LANGS.map(load)).then(
    (l) => Object.fromEntries(LANGS.map((lang, i) => [lang, l[i]])) as Record<Lang, I18n>,
  ));

/** Translates an English text into `lang` (the default language if null); a text without a translation stays as it is. */
export async function translate(lang: Lang | null, text: string, values?: MsgParams): Promise<string> {
  const i18n = (await i18ns())[lang ?? DEFAULT_LANG];
  const id = text in i18n.messages ? text : generateMessageId(text);
  return id in i18n.messages ? i18n._(id, values) : i18n._({ id: text, message: text, values });
}
