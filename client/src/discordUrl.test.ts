import { describe, expect, it } from 'vitest';
import { discordUrl } from './discordUrl';

describe('discordUrl', () => {
  it('hides the button when unset or empty', () => {
    expect(discordUrl(undefined)).toBeNull();
    expect(discordUrl('')).toBeNull();
    expect(discordUrl('   ')).toBeNull();
  });

  it('keeps an https invite, trimmed', () => {
    expect(discordUrl(' https://discord.gg/abc123 ')).toBe('https://discord.gg/abc123');
  });

  it('refuses anything that is not https', () => {
    expect(discordUrl('http://discord.gg/abc123')).toBeNull();
    expect(discordUrl('javascript:alert(1)')).toBeNull();
    expect(discordUrl('discord.gg/abc123')).toBeNull();
  });
});
