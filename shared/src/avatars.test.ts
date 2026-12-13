import { describe, expect, it } from 'vitest';
import { AVATARS, formatMinutes, getAvatar, isAvatarId, isUnlocked, unlockHint, unlockProgress, type Progress } from './avatars';

const none: Progress = { games: 0, wins: 0, playSeconds: 0, missions: [] };

describe('catalogue', () => {
  it('has unique ids', () => {
    const ids = AVATARS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has 5 free avatars', () => {
    expect(AVATARS.filter((a) => a.unlock.kind === 'free')).toHaveLength(5);
    expect(AVATARS.filter((a) => isUnlocked(a.unlock, none))).toHaveLength(5);
  });

  it('looks avatars up by id', () => {
    expect(isAvatarId('gatto')).toBe(true);
    expect(isAvatarId('drago')).toBe(false);
    expect(isAvatarId(null)).toBe(false);
    expect(getAvatar('gatto')?.name).toBe('Gatto');
    expect(getAvatar(null)).toBeUndefined();
  });
});

describe('unlocks', () => {
  it('counts games and wins', () => {
    const p = { ...none, games: 7, wins: 3 };
    expect(unlockProgress({ kind: 'games', count: 10 }, p)).toEqual({ current: 7, target: 10 });
    expect(isUnlocked({ kind: 'games', count: 5 }, p)).toBe(true);
    expect(isUnlocked({ kind: 'wins', count: 5 }, p)).toBe(false);
    expect(isUnlocked({ kind: 'wins', count: 3 }, p)).toBe(true);
  });

  it('counts play time in whole minutes', () => {
    const unlock = { kind: 'playtime', minutes: 30 } as const;
    expect(unlockProgress(unlock, { ...none, playSeconds: 30 * 60 - 1 })).toEqual({ current: 29, target: 30 });
    expect(isUnlocked(unlock, { ...none, playSeconds: 30 * 60 - 1 })).toBe(false);
    expect(isUnlocked(unlock, { ...none, playSeconds: 30 * 60 })).toBe(true);
  });

  it('checks missions', () => {
    const unlock = { kind: 'mission', missionId: 'm1', label: 'Missione' } as const;
    expect(isUnlocked(unlock, none)).toBe(false);
    expect(isUnlocked(unlock, { ...none, missions: ['m1'] })).toBe(true);
  });
});

describe('texts', () => {
  it('formats minutes', () => {
    expect(formatMinutes(0)).toBe('0 minuti');
    expect(formatMinutes(1)).toBe('1 minuto');
    expect(formatMinutes(45)).toBe('45 minuti');
    expect(formatMinutes(60)).toBe('1 ora');
    expect(formatMinutes(90)).toBe('1 ora e 30 minuti');
    expect(formatMinutes(121)).toBe('2 ore e 1 minuto');
    expect(formatMinutes(24 * 60)).toBe('24 ore');
  });

  it('describes how to unlock', () => {
    expect(unlockHint({ kind: 'free' })).toBe('Disponibile per tutti');
    expect(unlockHint({ kind: 'games', count: 5 })).toBe('Gioca 5 partite online');
    expect(unlockHint({ kind: 'wins', count: 10 })).toBe('Vinci 10 partite online');
    expect(unlockHint({ kind: 'playtime', minutes: 120 })).toBe('Gioca online per 2 ore');
    expect(unlockHint({ kind: 'mission', missionId: 'x', label: 'Fai X' })).toBe('Fai X');
  });
});
