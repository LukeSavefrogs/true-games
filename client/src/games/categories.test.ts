import { CATEGORY, type GameId, type SoloGameId } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { inSection, SECTION_IDS } from './categories';

const ids = Object.keys(CATEGORY) as (GameId | SoloGameId)[];

describe('catalog sections', () => {
  it('starts with all the games', () => {
    expect(SECTION_IDS[0]).toBe('all');
    expect(ids.every((id) => inSection(id, 'all'))).toBe(true);
  });

  it('has every game in at least one section besides "all"', () => {
    const others = SECTION_IDS.filter((s) => s !== 'all');
    expect(ids.filter((id) => !others.some((s) => inSection(id, s)))).toEqual([]);
  });

  it('can have a game in several sections', () => {
    expect(SECTION_IDS.filter((s) => inSection('memory', s))).toEqual(['all', 'arcade', 'casual', 'logic']);
    expect(SECTION_IDS.filter((s) => inSection('ludo', s))).toEqual(['all', 'board', 'cards-dice']);
    expect(SECTION_IDS.filter((s) => inSection('papersecrets', s))).toEqual(['all', 'casual']);
  });

  it('keeps word games out of "logic" unless they are puzzles too', () => {
    expect(SECTION_IDS.filter((s) => inSection('drawpass', s))).toEqual(['all', 'casual']);
    expect(SECTION_IDS.filter((s) => inSection('hangman', s))).toEqual(['all', 'casual', 'logic']);
  });
});
