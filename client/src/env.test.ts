import { describe, expect, it } from 'vitest';
import { envSchema } from './env';

describe('envSchema', () => {
  it('uses the defaults when nothing is set', () => {
    expect(envSchema.parse({})).toEqual({
      VITE_TURN_GAP_MS: 500,
      VITE_TURN_REMINDER_MS: undefined,
      VITE_CPU_PAUSE_LONGER_PERCENT: 20,
    });
  });

  it('reads numbers ≥ 0', () => {
    const env = envSchema.parse({ VITE_TURN_GAP_MS: '2000', VITE_TURN_REMINDER_MS: '0' });
    expect(env.VITE_TURN_GAP_MS).toBe(2000);
    expect(env.VITE_TURN_REMINDER_MS).toBe(0);
  });

  it('ignores missing or invalid numbers', () => {
    for (const v of ['', ' ', 'abc', '-5']) {
      const env = envSchema.parse({ VITE_TURN_GAP_MS: v, VITE_TURN_REMINDER_MS: v });
      expect(env.VITE_TURN_GAP_MS).toBe(500);
      expect(env.VITE_TURN_REMINDER_MS).toBeUndefined();
    }
  });
});
