import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChangelog, parseInline } from './changelog';

const read = (name: string) => parseChangelog(readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8'));

describe('parseChangelog', () => {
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
      { version: null, date: null, sections: [{ title: 'Added', items: ['One item on two lines.', 'Another.'] }] },
      { version: '0.1.0', date: '2026-12-13', sections: [{ title: 'Fixed', items: ['A bug.'] }] },
    ]);
  });

  it('keeps the paragraphs of an item', () => {
    const text = '## [0.1.0] - 2026-12-13\n\n### Added\n\n- First\n  line.\n\n  Second.\n\n- Next.';
    expect(parseChangelog(text)[0]!.sections[0]!.items).toEqual(['First line.\n\nSecond.', 'Next.']);
  });

  it('leaves out releases without items', () => {
    expect(parseChangelog('## [Unreleased]\n\n## [0.1.0] - 2026-12-13\n\n### Added\n\n- X')).toHaveLength(1);
  });
});

describe('parseInline', () => {
  it('splits code, bold and links', () => {
    expect(parseInline('Set `A_B`, **bold** and [docs](https://x.y).')).toEqual([
      { text: 'Set ' },
      { code: 'A_B' },
      { text: ', ' },
      { bold: 'bold' },
      { text: ' and ' },
      { link: 'docs', href: 'https://x.y' },
      { text: '.' },
    ]);
  });
});

describe('CHANGELOG translations', () => {
  const shape = (name: string) =>
    read(name).map((r) => ({ version: r.version, date: r.date, items: r.sections.map((s) => s.items.length) }));
  const english = shape('CHANGELOG.md');

  it('has releases', () => expect(english.length).toBeGreaterThan(0));
  it.each(['CHANGELOG.it.md', 'CHANGELOG.es.md'])('%s matches CHANGELOG.md', (name) => {
    expect(shape(name)).toEqual(english);
  });
});
