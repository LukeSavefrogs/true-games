import type { Lang } from '@veroplay/shared';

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

export interface ChangelogSection {
  /** "Added", "Changed", "Fixed"… in the file's language. */
  title: string;
  /** Inline Markdown: `code`, **bold** and [links](url); paragraphs split by a blank line. */
  items: string[];
}

export interface Release {
  /** null for the changes not released yet. */
  version: string | null;
  /** YYYY-MM-DD. */
  date: string | null;
  sections: ChangelogSection[];
}

/** Changelog in a language, newest release first. */
export const loadChangelog = async (lang: Lang) => parseChangelog((await FILES[lang]()).default);

const RELEASE = /^## \[([^\]]+)\](?:\s+-\s+(\d{4}-\d{2}-\d{2}))?/;

/**
 * Reads a Keep a Changelog file: `## [version] - date` headings, `### type`
 * sections and `- ` items, whose wrapped lines are indented. An indented line
 * after a blank one starts a new paragraph of the item. The title, intro and
 * link references are left out.
 */
export function parseChangelog(text: string): Release[] {
  const releases: Release[] = [];
  let section: ChangelogSection | undefined;
  let blank = false;
  for (const line of text.split(/\r?\n/)) {
    const release = RELEASE.exec(line);
    if (release) {
      const version = release[1]!.toLowerCase() === 'unreleased' ? null : release[1]!;
      releases.push({ version, date: release[2] ?? null, sections: [] });
      section = undefined;
    } else if (line.startsWith('### ') && releases.length) {
      section = { title: line.slice(4).trim(), items: [] };
      releases.at(-1)!.sections.push(section);
    } else if (line.startsWith('- ') && section) {
      section.items.push(line.slice(2).trim());
    } else if (/^\s+\S/.test(line) && section?.items.length) {
      section.items[section.items.length - 1] += `${blank ? '\n\n' : ' '}${line.trim()}`;
    }
    blank = line.trim() === '';
  }
  return releases.filter((r) => r.sections.some((s) => s.items.length));
}

export type Inline = { text: string } | { code: string } | { bold: string } | { link: string; href: string };

const INLINE = /`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Splits an item's inline Markdown into plain text, code, bold and links. */
export function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    if (m[1] !== undefined) parts.push({ code: m[1] });
    else if (m[2] !== undefined) parts.push({ bold: m[2] });
    else parts.push({ link: m[3]!, href: m[4]! });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
