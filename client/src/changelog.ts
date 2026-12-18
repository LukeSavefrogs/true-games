import type { Lang } from '@veroplay/shared';
import { parser } from 'keep-a-changelog';

/*
 * The changelog shown in the app (/changelog): CHANGELOG.md (English) and its
 * translations at the root of the repository, read as text at build time and
 * loaded only when the page opens.
 */

const FILES = {
  en: () => import('../../CHANGELOG.md?raw'),
  it: () => import('../../CHANGELOG.it.md?raw'),
  es: () => import('../../CHANGELOG.es.md?raw'),
} satisfies Record<Lang, () => Promise<{ default: string }>>;

type ChangeType = 'added' | 'changed' | 'deprecated' | 'removed' | 'fixed' | 'security';

/** Section headings of each language, as the changelog files write them. */
const HEADINGS: Record<Lang, Record<ChangeType, string>> = {
  en: {
    added: 'Added',
    changed: 'Changed',
    deprecated: 'Deprecated',
    removed: 'Removed',
    fixed: 'Fixed',
    security: 'Security',
  },
  it: {
    added: 'Aggiunto',
    changed: 'Modificato',
    deprecated: 'Deprecato',
    removed: 'Rimosso',
    fixed: 'Corretto',
    security: 'Sicurezza',
  },
  es: {
    added: 'Añadido',
    changed: 'Cambiado',
    deprecated: 'Obsoleto',
    removed: 'Eliminado',
    fixed: 'Corregido',
    security: 'Seguridad',
  },
};

export interface ChangelogSection {
  /** "Added", "Changed", "Fixed"… in the file's language. */
  title: string;
  /** Each entry's Markdown, paragraphs split by a blank line. */
  items: string[];
}

export interface Release {
  /** null for the changes not released yet. */
  version: string | null;
  /** YYYY-MM-DD. */
  date: string | null;
  sections: ChangelogSection[];
}

/**
 * keep-a-changelog only knows the English section headings: this turns the
 * localized ones into English before parsing, and back into the language's
 * own titles after.
 */
export class LocalizedChangelogParser {
  private readonly headings: Record<ChangeType, string>;
  private readonly types: Map<string, ChangeType>;

  constructor(lang: Lang) {
    this.headings = HEADINGS[lang];
    this.types = new Map(
      Object.entries(this.headings).map(([type, title]) => [title.toLowerCase(), type as ChangeType]),
    );
  }

  /** Releases with at least one entry, newest first. */
  parse(markdown: string): Release[] {
    const english = markdown.replace(/^### +(.+?) *$/gm, (line, title: string) => {
      const type = this.types.get(title.toLowerCase());
      return type ? `### ${HEADINGS.en[type]}` : line;
    });
    return parser(english)
      .releases.map((release) => ({
        version: release.version ? String(release.version) : null,
        date: release.date ? release.date.toISOString().slice(0, 10) : null,
        sections: [...release.changes]
          .filter(([, changes]) => changes.length)
          .map(([type, changes]) => ({
            title: this.headings[type as ChangeType],
            items: changes.map((c) => plainIssues(c.description ? `${c.title}\n\n${c.description}` : c.title)),
          })),
      }))
      .filter((release) => release.sections.length);
  }
}

/** keep-a-changelog turns "#1" into the issue link "[#1]": players read it as plain text. */
const plainIssues = (text: string) => text.replace(/\[#(\d+)\](?!\()/g, '#$1');

/** Changelog in a language, newest release first. */
export const loadChangelog = async (lang: Lang) =>
  new LocalizedChangelogParser(lang).parse((await FILES[lang]()).default);
