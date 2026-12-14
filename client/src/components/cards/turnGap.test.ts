import { describe, expect, it } from 'vitest';
import { parseGap } from './turnGap';

describe('parseGap', () => {
  it('reads milliseconds', () => {
    expect(parseGap('2000')).toBe(2000);
    expect(parseGap('0')).toBe(0);
  });
  it('falls back to the default', () => {
    for (const v of [undefined, '', ' ', 'abc', '-5']) expect(parseGap(v)).toBe(2000);
  });
});
