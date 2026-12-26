/*
 * Languages of the site. Texts are written in English and the
 * English text is also the id of its translations: the client translates it
 * with Lingui when showing it (see client/src/i18n).
 */

export const LANGS = ['it', 'en', 'es'] as const;
export type Lang = (typeof LANGS)[number];
/** Language of who hasn't chosen one. */
export const DEFAULT_LANG: Lang = 'it';
/** Language the texts are written in: the source of the translations. */
export const SOURCE_LANG: Lang = 'en';

export const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

/** Values to put in a text's `{name}` placeholders. */
export type MsgParams = Record<string, string | number>;

/**
 * Marks an English text shown to players, so it gets a translation. It
 * returns the text as it is: `client/lingui.config.ts` extracts it and the
 * client translates it with `tr()`.
 */
export const msg = <T extends string>(text: T): T => text;
