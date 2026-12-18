import { isSudokuLevel, SUDOKU_MAX_MISTAKES, type SudokuState } from '@veroplay/shared';

export const SAVED_KEY = 'veroplay:sudoku-game';

/** A game in progress, kept on the device so it can be resumed. */
export interface Saved {
  state: SudokuState;
  seconds: number;
}

/** 81 whole numbers from 0 to `max`. */
const isGrid = (v: unknown, max: number): v is number[] =>
  Array.isArray(v) && v.length === 81 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= max);
const isCount = (n: unknown, max: number): n is number =>
  Number.isInteger(n) && (n as number) >= 0 && (n as number) < max;

/** The saved game, if it's still a game that can be played (it may be old or edited by hand). */
export function readSaved(): Saved | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null') as Partial<Saved> | null;
    const s = raw?.state;
    if (!s || !isSudokuLevel(s.level) || s.over) return null;
    if (!isGrid(s.givens, 9) || !isGrid(s.solution, 9) || !isGrid(s.values, 9) || !isGrid(s.notes, 1022)) return null;
    if (s.solution.some((d) => d === 0) || s.givens.some((d, i) => d !== 0 && d !== s.solution[i])) return null;
    if (s.values.some((d, i) => s.givens[i] !== 0 && d !== s.givens[i])) return null;
    if (!Array.isArray(s.boxesDone) || s.boxesDone.length !== 9 || !s.boxesDone.every((b) => typeof b === 'boolean'))
      return null;
    if (!isCount(s.mistakes, SUDOKU_MAX_MISTAKES[s.level]) || !isCount(s.hints, 10)) return null;
    return { state: s, seconds: Math.max(0, Math.floor(Number(raw.seconds) || 0)) };
  } catch {
    return null;
  }
}

/** The cells the player found, hints included: the score for the missions. */
export const sudokuFound = (s: SudokuState) => s.values.filter((v, i) => !s.givens[i] && v === s.solution[i]).length;

/** Writes to the device; a full or blocked storage only loses the save, not the game. */
export function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Nothing to do: the game goes on without being saved.
  }
}
