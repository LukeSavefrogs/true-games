import { describe, expect, it } from 'vitest';
import { unavailableHoldMs } from './env';

describe('unavailableHoldMs', () => {
  it('reads the minutes, 30 by default', () => {
    expect(unavailableHoldMs('')).toBe(30 * 60_000);
    expect(unavailableHoldMs('5')).toBe(5 * 60_000);
    expect(unavailableHoldMs('0')).toBe(0);
  });

  it.each(['-1', 'abc', '1441'])('refuses %s', (value) => {
    expect(() => unavailableHoldMs(value)).toThrow('Invalid UNAVAILABLE_HOLD_MINUTES');
  });
});
