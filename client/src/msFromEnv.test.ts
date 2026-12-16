import { describe, expect, it } from 'vitest';
import { msFromEnv } from './msFromEnv';

describe('msFromEnv', () => {
  it('reads milliseconds', () => {
    expect(msFromEnv('2000')).toBe(2000);
    expect(msFromEnv('0')).toBe(0);
  });
  it('ignores missing or invalid values', () => {
    for (const v of [undefined, '', ' ', 'abc', '-5']) expect(msFromEnv(v)).toBeUndefined();
  });
});
