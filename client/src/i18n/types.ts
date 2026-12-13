import type { Lang } from '@veroplay/shared';

/** Languages translated from Italian. */
export type TargetLang = Exclude<Lang, 'it'>;

/**
 * Translations of one area of the site: Italian text -> translated text,
 * for every language. `{name}` placeholders must be kept as they are.
 */
export type Catalog = Record<TargetLang, Record<string, string>>;
