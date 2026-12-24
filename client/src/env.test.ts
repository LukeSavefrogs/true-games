import { describe, expect, it } from 'vitest';
import { envSchema } from './env';

describe('envSchema', () => {
  it('uses the defaults when nothing is set', () => {
    expect(envSchema.parse({})).toEqual({
      VITE_TURN_GAP_MS: 500,
      VITE_TURN_REMINDER_MS: undefined,
      VITE_CPU_PAUSE_LONGER_PERCENT: 20,
      VITE_DISCORD_URL: undefined,
      VITE_ONBOARDING_ENABLED: true,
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

  it('turns the onboarding off only when asked', () => {
    for (const v of ['false', ' FALSE ', '0', 'off'])
      expect(envSchema.parse({ VITE_ONBOARDING_ENABLED: v }).VITE_ONBOARDING_ENABLED).toBe(false);
    for (const v of ['', ' ', 'true', '1', 'abc'])
      expect(envSchema.parse({ VITE_ONBOARDING_ENABLED: v }).VITE_ONBOARDING_ENABLED).toBe(true);
  });

  it('reads https URLs, trimmed', () => {
    expect(envSchema.parse({ VITE_DISCORD_URL: ' https://discord.gg/abc ' }).VITE_DISCORD_URL).toBe(
      'https://discord.gg/abc',
    );
  });

  it('ignores non-https URLs', () => {
    for (const v of ['', 'http://discord.gg/abc', 'javascript:alert(1)', 'discord.gg/abc'])
      expect(envSchema.parse({ VITE_DISCORD_URL: v }).VITE_DISCORD_URL).toBeUndefined();
  });
});
