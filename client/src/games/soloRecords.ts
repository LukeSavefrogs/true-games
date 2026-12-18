import type { MessageDescriptor } from '@lingui/core';
import { msg, plural } from '@lingui/core/macro';
import { SOLO_RULES, type SoloResultGameId } from '@veroplay/shared';

/*
 * How the records of single-player games are shown in the leaderboard.
 * Every game in SOLO_RESULT_GAMES needs a line in each map.
 */

/** Short names of each game's levels, in the order of SOLO_RULES' `levels`. */
export const SOLO_LEVEL_NAMES: Record<SoloResultGameId, Record<string, MessageDescriptor>> = {
  snake: { classic: msg`Classica`, easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile` },
  sudoku: { easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile`, master: msg`Master` },
  solitaire: { 1: msg`1 carta`, 3: msg`3 carte` },
  '2048': {},
  fifteen: {},
  blocks: { easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile` },
  blockpuzzle: { 8: msg`8×8`, 9: msg`9×9`, 10: msg`10×10` },
  mole: { lives: msg`Tre vite`, easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile` },
};

/** What a score counts, for the games whose record is a score. */
const SCORE_UNITS: Record<SoloResultGameId, ((n: number) => string) | null> = {
  snake: (n) => plural(n, { one: '# frutto', other: '# frutti' }),
  sudoku: null,
  solitaire: null,
  '2048': null,
  fifteen: null,
  blocks: (n) => plural(n, { one: '# punto', other: '# punti' }),
  blockpuzzle: (n) => plural(n, { one: '# punto', other: '# punti' }),
  mole: (n) => plural(n, { one: '# punto', other: '# punti' }),
};

/** What a record is, for the games whose score needs saying. */
export const RECORD_HINTS: Partial<Record<SoloResultGameId, MessageDescriptor>> = {
  '2048': msg`La tessera più alta fatta in una partita.`,
};

/** Name of the record column, for the games whose score needs saying. */
export const RECORD_COLUMNS: Partial<Record<SoloResultGameId, MessageDescriptor>> = {
  '2048': msg`Tessera`,
};

/** 4:05, or 1:02:03 past an hour. */
export function formatClock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** "42 frutti" or "4:05", as the game's records go. */
export function formatRecord(gameId: SoloResultGameId, value: number) {
  if (SOLO_RULES[gameId].record === 'time') return formatClock(value);
  return SCORE_UNITS[gameId]?.(value) ?? String(value);
}
