import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LocalizedChangelogParser } from './changelog';

const parseChangelog = (text: string) => new LocalizedChangelogParser('en').parse(text);

const read = (name: string, lang: 'en' | 'it' | 'es') =>
  new LocalizedChangelogParser(lang).parse(readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8'));

describe('LocalizedChangelogParser', () => {
  it('reads releases, sections and wrapped items', () => {
    const text = [
      '# Changelog',
      '',
      'Intro.',
      '',
      '## [Unreleased]',
      '',
      '### Added',
      '',
      '- One item',
      '  on two lines.',
      '- Another.',
      '',
      '## [0.1.0] - 2026-12-13',
      '',
      '### Fixed',
      '',
      '- A bug.',
      '',
      '[unreleased]: https://example.com',
    ].join('\n');
    expect(parseChangelog(text)).toEqual([
      { version: null, date: null, sections: [{ title: 'Added', items: ['One item\non two lines.', 'Another.'] }] },
      { version: '0.1.0', date: '2026-12-13', sections: [{ title: 'Fixed', items: ['A bug.'] }] },
    ]);
  });

  it('keeps the paragraphs of an item', () => {
    const text = '# Changelog\n\n## [0.1.0] - 2026-12-13\n\n### Added\n\n- First\n  line.\n\n  Second.\n\n- Next.';
    expect(parseChangelog(text)[0]!.sections[0]!.items).toEqual(['First\nline.\n\nSecond.', 'Next.']);
  });

  it('reads and keeps the localized section titles', () => {
    const text = '# Changelog\n\n## [0.1.0] - 2026-12-13\n\n### Aggiunto\n\n- X\n\n### Corretto\n\n- Y';
    expect(new LocalizedChangelogParser('it').parse(text)[0]!.sections.map((s) => s.title)).toEqual([
      'Aggiunto',
      'Corretto',
    ]);
  });

  it('keeps "#1" as written', () => {
    const text = '# Changelog\n\n## [0.1.0] - 2026-12-13\n\n### Added\n\n- The #1 player.';
    expect(parseChangelog(text)[0]!.sections[0]!.items).toEqual(['The #1 player.']);
  });

  it('leaves out releases without items', () => {
    expect(
      parseChangelog('# Changelog\n\n## [Unreleased]\n\n## [0.1.0] - 2026-12-13\n\n### Added\n\n- X'),
    ).toHaveLength(1);
  });
});

describe('CHANGELOG translations', () => {
  const shape = (name: string, lang: 'en' | 'it' | 'es') =>
    read(name, lang).map((r) => ({ version: r.version, date: r.date, items: r.sections.map((s) => s.items.length) }));
  const english = shape('CHANGELOG.md', 'en');

  it('has releases', () => expect(english.length).toBeGreaterThan(0));
  it.each([
    ['CHANGELOG.it.md', 'it'],
    ['CHANGELOG.es.md', 'es'],
  ] as const)('%s matches CHANGELOG.md', (name, lang) => {
    expect(shape(name, lang)).toEqual(english);
  });
});
