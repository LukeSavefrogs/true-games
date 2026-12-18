import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChangelog } from './changelog';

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
      { version: null, date: null, sections: [{ title: 'Added', items: ['One item\non two lines.', 'Another.'] }] },
      { version: '0.1.0', date: '2026-12-13', sections: [{ title: 'Fixed', items: ['A bug.'] }] },
    ]);
  });

  it('keeps the paragraphs of an item', () => {
    const text = '## [0.1.0] - 2026-12-13\n\n### Added\n\n- First\n  line.\n\n  Second.\n\n- Next.';
    expect(parseChangelog(text)[0]!.sections[0]!.items).toEqual(['First\nline.\n\nSecond.', 'Next.']);
  });

  it('leaves out releases without items', () => {
    expect(parseChangelog('## [Unreleased]\n\n## [0.1.0] - 2026-12-13\n\n### Added\n\n- X')).toHaveLength(1);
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
