import { describe, expect, it } from 'vitest';
import { envMs } from './envMs';

describe('envMs', () => {
  it('reads milliseconds', () => {
    expect(envMs('2000')).toBe(2000);
    expect(envMs('0')).toBe(0);
  });
  it('ignores missing or invalid values', () => {
    for (const v of [undefined, '', ' ', 'abc', '-5']) expect(envMs(v)).toBeUndefined();
  });
});
