import { GAME_NAMES } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { SEARCH_ALIASES, searchGames } from './search';

type Id = keyof typeof SEARCH_ALIASES;
const games = (Object.keys(SEARCH_ALIASES) as Id[]).map((id) => ({
  id,
  name: (GAME_NAMES as Record<string, string>)[id] ?? id,
}));
const search = (query: string) => [...searchGames(query, games)];

describe('game search', () => {
  it('finds every game by its title and each of its aliases', () => {
    for (const { id, name } of games)
      for (const query of [name, ...SEARCH_ALIASES[id]]) expect(search(query), query).toContain(id);
  });

  it.each([
    ['tetris', 'blocks'],
    ['tetriz', 'blocks'],
    ['TETR', 'blocks'],
    ['forza 4', 'line4'],
    ['four in a row', 'line4'],
    ['parchis', 'ludo'],
    ['uno', 'scartino'],
    ['tris', 'tictactoe'],
    ['tictactoe', 'tictactoe'],
    ['sudocu', 'sudoku'],
    ['flotta', 'battleship'],
    ['scissors', 'rps'],
    ['tijera', 'rps'],
    ['mole', 'mole'],
    ['quindici', 'fifteen'],
    ['kittens', 'habanero'],
    ['blast', 'blockpuzzle'],
    ['monopoli', 'boardrent'],
    ['monopoly', 'boardrent'],
  ])('finds only the right game for "%s"', (query, id) => {
    expect(search(query)).toEqual([id]);
  });

  it.each(['3 in fila', '3 in a row', '3 en raya'])('finds Tris for "%s"', (query) => {
    expect(search(query)).toContain('tictactoe');
  });

  it('finds both dice games for "dadi"', () => {
    expect(search('dadi').sort()).toEqual(['farkle', 'fivedice']);
  });

  it('finds nothing for an unknown name', () => {
    expect(search('cluedo')).toEqual([]);
  });
});
