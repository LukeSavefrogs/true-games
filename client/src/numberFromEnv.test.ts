import { describe, expect, it } from 'vitest';
import { numberFromEnv } from './numberFromEnv';

describe('numberFromEnv', () => {
  it('reads numbers', () => {
    expect(numberFromEnv('2000')).toBe(2000);
    expect(numberFromEnv('0')).toBe(0);
  });
  it('ignores missing or invalid values', () => {
    for (const v of [undefined, '', ' ', 'abc', '-5']) expect(numberFromEnv(v)).toBeUndefined();
  });
});
