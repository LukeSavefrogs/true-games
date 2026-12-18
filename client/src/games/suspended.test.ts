import { solSoloSetup, sudokuGenerate, sudokuStart } from '@veroplay/shared';
import { beforeEach, expect, it, vi } from 'vitest';

const reported = vi.hoisted(
  () => [] as { gameId: string; level: string | null; won: boolean; score: number; seconds: number }[],
);
vi.mock('../net/solo', () => ({ reportSolo: (r: (typeof reported)[number]) => reported.push(r) }));

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

const { endSuspendedGames, isResumable, suspendedGames } = await import('./suspended');

const SUDOKU = 'veroplay:sudoku-game';
const SOLITAIRE = 'veroplay:solitaire-game';
const sudoku = sudokuStart(sudokuGenerate('easy'));
const board = solSoloSetup(3).player.board;

beforeEach(() => {
  store.clear();
  reported.length = 0;
  store.set(SUDOKU, JSON.stringify({ state: sudoku, seconds: 120 }));
  store.set(SOLITAIRE, JSON.stringify({ board, seconds: 300 }));
});

it('ends every saved game as lost and reports it', () => {
  endSuspendedGames();
  expect(store.has(SUDOKU)).toBe(false);
  expect(store.has(SOLITAIRE)).toBe(false);
  expect(reported).toEqual([
    { gameId: 'sudoku', level: 'easy', won: false, score: 0, seconds: 120 },
    { gameId: 'solitaire', level: '3', won: false, score: 0, seconds: 300 },
  ]);
  expect(JSON.parse(store.get('veroplay:solitaire-stats')!)).toEqual({ 3: { played: 1, won: 0 } });
});

it('keeps the game being played', () => {
  endSuspendedGames('sudoku');
  expect(store.has(SUDOKU)).toBe(true);
  expect(store.has(SOLITAIRE)).toBe(false);
  expect(reported.map((r) => r.gameId)).toEqual(['solitaire']);
});

it('reports nothing without saved games', () => {
  store.clear();
  endSuspendedGames();
  expect(reported).toEqual([]);
  expect(store.size).toBe(0);
});

it('ends a 2048 game with its biggest tile, won from 2048 on', () => {
  store.clear();
  const cells = [2048, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2];
  const state = { cells, score: 21000, moves: 900, won: true, over: false, seed: 5 };
  store.set('veroplay:2048-game', JSON.stringify({ state, prev: null, seconds: 1500, keepGoing: true }));
  expect(suspendedGames().map((g) => g.won)).toEqual([true]);
  endSuspendedGames();
  expect(reported).toEqual([{ gameId: '2048', level: null, won: true, score: 2048, seconds: 1500 }]);
  expect(store.has('veroplay:2048-game')).toBe(false);
});

it('ends a Gioco del 15 game as lost, with its moves', () => {
  store.clear();
  const tiles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15];
  store.set('veroplay:fifteen-game', JSON.stringify({ state: { tiles, moves: 75, solved: false }, seconds: 200 }));
  expect(suspendedGames().map((g) => g.won)).toEqual([false]);
  endSuspendedGames();
  expect(reported).toEqual([{ gameId: 'fifteen', level: null, won: false, score: 75, seconds: 200 }]);
  expect(store.has('veroplay:fifteen-game')).toBe(false);
});

it('knows which modes keep a game left halfway', () => {
  expect(isResumable('sudoku', 'solo')).toBe(true);
  expect(isResumable('solitaire', 'solo')).toBe(true);
  expect(isResumable('solitaire', 'cpu')).toBe(false);
  expect(isResumable('2048', 'solo')).toBe(true);
  expect(isResumable('fifteen', 'solo')).toBe(true);
  expect(isResumable('snake', 'solo')).toBe(false);
});

it('lists the games left halfway, except the one being played', () => {
  expect(suspendedGames()).toHaveLength(2);
  // Sudoku and Solitaire always end as lost.
  expect(suspendedGames().every((g) => !g.won)).toBe(true);
  expect(suspendedGames('sudoku')).toHaveLength(1);
  endSuspendedGames();
  expect(suspendedGames()).toEqual([]);
});
