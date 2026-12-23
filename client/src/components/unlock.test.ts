import { i18n } from '@lingui/core';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { messages as en } from '../i18n/locales/en.po';
import { messages as it_ } from '../i18n/locales/it.po';
import { missionText } from './missionRules';
import { formatMinutes, unlockHint } from './unlock';

// The games (through missionRules) send single-player results and presence: no socket here.
vi.mock('../net/solo', () => ({ reportSolo: () => {} }));
vi.mock('../net/localPlay', () => ({ usePlayingHere: () => {}, useGameOverHere: () => {} }));

beforeAll(() => {
  i18n.load({ it: it_, en });
});

describe('formatMinutes', () => {
  it('writes hours and minutes in Italian', () => {
    i18n.activate('it');
    expect(formatMinutes(0)).toBe('0 minuti');
    expect(formatMinutes(1)).toBe('1 minuto');
    expect(formatMinutes(45)).toBe('45 minuti');
    expect(formatMinutes(60)).toBe('1 ora');
    expect(formatMinutes(90)).toBe('1 ora e 30 minuti');
    expect(formatMinutes(121)).toBe('2 ore e 1 minuto');
    expect(formatMinutes(24 * 60)).toBe('24 ore');
  });

  it('follows the language', () => {
    i18n.activate('en');
    expect(formatMinutes(1)).toBe('1 minute');
    expect(formatMinutes(121)).toBe('2 hours and 1 minute');
  });
});

describe('unlockHint', () => {
  it('describes how to unlock', () => {
    i18n.activate('it');
    expect(unlockHint({ kind: 'free' })).toBe('Disponibile per tutti');
    expect(unlockHint({ kind: 'games', count: 5 })).toBe('Gioca 5 partite online');
    expect(unlockHint({ kind: 'wins', count: 10 })).toBe('Vinci 10 partite online');
    expect(unlockHint({ kind: 'playtime', minutes: 120 })).toBe('Gioca online per 2 ore');
    expect(unlockHint({ kind: 'mission', missionId: 'fast-3' })).toBe(
      'Missione: Completa la seconda sfida a tempo di 3 giochi',
    );
    expect(unlockHint({ kind: 'mission', missionId: 'x' })).toBe('Completa una missione');
  });

  it('follows the language', () => {
    i18n.activate('en');
    expect(unlockHint({ kind: 'games', count: 1 })).toBe('Play 1 online game');
    expect(unlockHint({ kind: 'mission', missionId: 'fast-3' })).toBe(
      'Mission: Complete the second timed challenge of 3 games',
    );
  });
});

describe('missionText', () => {
  it('names the game, the score and the level of single-player missions', () => {
    i18n.activate('it');
    expect(missionText({ kind: 'soloScore', gameId: 'snake', count: 500 })).toBe('Snake: mangia 500 frutti in totale');
    expect(missionText({ kind: 'soloBest', gameId: 'snake', count: 30, level: 'hard' })).toBe(
      'Snake: mangia 30 frutti in una partita (Difficile)',
    );
    expect(missionText({ kind: 'soloGames', gameId: 'sudoku', count: 10, won: true, minLevel: 'medium' })).toBe(
      'Sudoku: vinci 10 partite (Medio o superiore)',
    );
    i18n.activate('en');
    expect(missionText({ kind: 'soloPlaytime', gameId: 'snake', minutes: 120 })).toBe('Snake: play for 2 hours');
  });
});
