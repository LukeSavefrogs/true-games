import { describe, expect, it } from 'vitest';
import { awayAfterMs, offlineAfterMs, unavailableHoldMs } from './env';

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

describe('awayAfterMs', () => {
  it('reads the seconds, 5 minutes by default', () => {
    expect(awayAfterMs('')).toBe(5 * 60_000);
    expect(awayAfterMs('90')).toBe(90_000);
  });

  it.each(['0', '-1', 'abc', '86401'])('refuses %s', (value) => {
    expect(() => awayAfterMs(value)).toThrow('Invalid AWAY_AFTER_SECONDS');
  });
});

describe('offlineAfterMs', () => {
  it('reads the seconds, 30 minutes by default', () => {
    expect(offlineAfterMs('')).toBe(30 * 60_000);
    expect(offlineAfterMs('90')).toBe(90_000);
  });

  it.each(['0', '-1', 'abc', '86401'])('refuses %s', (value) => {
    expect(() => offlineAfterMs(value)).toThrow('Invalid OFFLINE_AFTER_SECONDS');
  });
});
