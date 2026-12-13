import { describe, expect, it } from 'vitest';
import { cleanOptions, defaultOptions, joinNames, type GameOption } from './game';
import { POINTS } from './points';
import { games, getGame, isGameId } from './registry';

const defs: GameOption[] = [
  { id: 'a', label: 'A', default: true },
  { id: 'b', label: 'B', default: false },
];

describe('joinNames', () => {
  it('joins names in Italian', () => {
    expect(joinNames([])).toBe('');
    expect(joinNames(['Anna'])).toBe('Anna');
    expect(joinNames(['Anna', 'Bea'])).toBe('Anna e Bea');
    expect(joinNames(['Anna', 'Bea', 'Ciro'])).toBe('Anna, Bea e Ciro');
  });
});

describe('options', () => {
  it('uses the defaults', () => {
    expect(defaultOptions(defs)).toEqual({ a: true, b: false });
    expect(defaultOptions()).toEqual({});
  });

  it('keeps only known boolean values', () => {
    expect(cleanOptions(defs, { a: false, b: 'yes', c: true })).toEqual({ a: false, b: false });
    expect(cleanOptions(defs, { b: true })).toEqual({ a: true, b: true });
  });

  it('falls back to the defaults for garbage input', () => {
    for (const raw of [null, undefined, 42, 'x', []]) {
      expect(cleanOptions(defs, raw)).toEqual({ a: true, b: false });
    }
  });
});

describe('registry', () => {
  it('registers every game under its own id', () => {
    for (const [id, game] of Object.entries(games)) {
      expect(game.id).toBe(id);
      expect(isGameId(id)).toBe(true);
      expect(getGame(id as keyof typeof games)).toBe(game);
      expect(game.minPlayers).toBeLessThanOrEqual(game.maxPlayers);
    }
  });

  it('rejects unknown ids', () => {
    for (const id of ['nope', 'toString', '__proto__', '', 1, null]) expect(isGameId(id)).toBe(false);
  });

  it('gives each option a unique id', () => {
    for (const game of Object.values(games)) {
      const ids = (game.options ?? []).map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('points', () => {
  it('awards 3 for a win and 1 for a draw', () => {
    expect(POINTS).toEqual({ win: 3, draw: 1, loss: 0 });
  });
});
