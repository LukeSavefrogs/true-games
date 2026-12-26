import { describe, expect, it } from 'vitest';
import { cleanOptions, defaultOptions, seatTeams, type GameOption } from './game';
import { games, getGame, isCatalogGameId, isGameId } from './registry';

const defs: GameOption[] = [
  { id: 'a', label: 'A', default: true },
  { id: 'b', label: 'B', default: false },
];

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
    for (const id of ['nope', 'toString', '__proto__', '', 1, null]) {
      expect(isGameId(id)).toBe(false);
      expect(isCatalogGameId(id)).toBe(false);
    }
  });

  it('keeps single-player games out of the online ones', () => {
    expect(isGameId('snake')).toBe(false);
    expect(isCatalogGameId('snake')).toBe(true);
    // Sudoku is played alone and online (1 vs 1).
    expect(isGameId('sudoku')).toBe(true);
    expect(isCatalogGameId('tictactoe')).toBe(true);
  });

  it('gives each option a unique id', () => {
    for (const game of Object.values(games)) {
      const ids = (game.options ?? []).map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('seatTeams', () => {
  const couples = [0, 1, 0, 1];

  it('puts partners in the same team, keeping the others in place', () => {
    expect(seatTeams(['a', 'b', 'c', 'd'], couples, [['a', 'b']])).toEqual(['a', 'c', 'b', 'd']);
    expect(seatTeams(['a', 'b', 'c', 'd'], couples, [])).toEqual(['a', 'b', 'c', 'd']);
    expect(seatTeams(['a', 'b', 'c', 'd'], couples, [['a', 'c']])).toEqual(['a', 'b', 'c', 'd']);
  });

  it('seats two couples against each other', () => {
    const seats = seatTeams(['a', 'b', 'c', 'd'], couples, [
      ['a', 'd'],
      ['b', 'c'],
    ]);
    expect(seats).toEqual(['a', 'b', 'd', 'c']);
  });

  it('ignores pairs that are missing, repeated or too many', () => {
    expect(
      seatTeams(['a', 'b', 'c', 'd'], couples, [
        ['a', 'x'],
        ['a', 'a'],
      ]),
    ).toEqual(['a', 'b', 'c', 'd']);
    expect(
      seatTeams(['a', 'b', 'c', 'd'], couples, [
        ['a', 'b'],
        ['a', 'c'],
      ]),
    ).toEqual(['a', 'c', 'b', 'd']);
    expect(seatTeams(['a', 'b', 'c'], couples, [['a', 'b']])).toEqual(['a', 'b', 'c']);
  });

  it('matches the teams of Briscola and Scopa in 4', () => {
    expect(getGame('briscola').teams?.(4)).toEqual(couples);
    expect(getGame('scopa').teams?.(4)).toEqual(couples);
    expect(getGame('briscola').teams?.(2)).toBeNull();
    expect(getGame('tictactoe').teams).toBeUndefined();
  });
});
