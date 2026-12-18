import type { Lang } from '@veroplay/shared';
import type { ListItem, Nodes } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString as plainText } from 'mdast-util-to-string';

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
  /** Each entry's Markdown, without its list marker and indentation. */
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

const RELEASE = /^\[([^\]]+)\](?:\s+-\s+(\d{4}-\d{2}-\d{2}))?/;

/**
 * Reads a Keep a Changelog file: `## [version] - date` headings, `### type`
 * sections and their list items. The title, intro and link references are
 * left out.
 */
export function parseChangelog(text: string): Release[] {
  const releases: Release[] = [];
  let section: ChangelogSection | undefined;
  for (const node of fromMarkdown(text).children) {
    if (node.type === 'heading' && node.depth === 2) {
      // From the source: a link definition would turn `[1.0.0]` into a link.
      const release = RELEASE.exec(source(text, node).replace(/^#+\s*/, ''));
      section = undefined;
      if (!release) continue;
      const version = release[1]!.toLowerCase() === 'unreleased' ? null : release[1]!;
      releases.push({ version, date: release[2] ?? null, sections: [] });
    } else if (node.type === 'heading' && node.depth === 3 && releases.length) {
      section = { title: plainText(node).trim(), items: [] };
      releases.at(-1)!.sections.push(section);
    } else if (node.type === 'list' && section) {
      for (const item of node.children) section.items.push(itemSource(text, item));
    }
  }
  return releases.filter((r) => r.sections.some((s) => s.items.length));
}

/** A node's Markdown as written in the file. */
const source = (text: string, node: Nodes) => text.slice(node.position?.start.offset, node.position?.end.offset);

/** A list item's Markdown as written in the file, without its indentation. */
function itemSource(text: string, item: ListItem): string {
  const first = item.children[0]?.position;
  const last = item.children.at(-1)?.position;
  if (!first || !last) return '';
  const indent = first.start.column - 1;
  return text
    .slice(first.start.offset, last.end.offset)
    .split('\n')
    .map((line) => line.replace(new RegExp(`^ {0,${indent}}`), ''))
    .join('\n');
}
