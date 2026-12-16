import { describe, expect, it } from 'vitest';
import { parseNonNegative } from './parseNonNegative';

describe('parseNonNegative', () => {
  it('reads numbers', () => {
    expect(parseNonNegative('2000')).toBe(2000);
    expect(parseNonNegative('0')).toBe(0);
  });
  it('ignores missing or invalid values', () => {
    for (const v of [undefined, '', ' ', 'abc', '-5']) expect(parseNonNegative(v)).toBeUndefined();
  });
});
