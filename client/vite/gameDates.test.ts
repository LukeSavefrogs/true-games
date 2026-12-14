import { describe, expect, it } from 'vitest';
import { addedDate } from './gameDates';

describe('addedDate', () => {
  const commits = [
    { hash: 'b', date: '2026-12-14T10:35:05+01:00' },
    { hash: 'a', date: '2026-12-13T09:00:00+01:00' },
  ];

  it('takes the oldest commit that added the folder', () => {
    expect(addedDate(commits, new Set())).toBe('2026-12-13T09:00:00+01:00');
  });

  it('ignores the boundary commit of a shallow clone', () => {
    expect(addedDate(commits, new Set(['a']))).toBeUndefined();
  });

  it('is undefined for a folder not committed yet', () => {
    expect(addedDate([], new Set())).toBeUndefined();
  });
});
