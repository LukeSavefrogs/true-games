import type { MessageDescriptor } from '@lingui/core';
import { msg, plural } from '@lingui/core/macro';
import { SOLO_RULES, type SoloResultGameId } from '@veroplay/shared';

/*
 * How the records of single-player games are shown in the leaderboard.
 * Every game in SOLO_RESULT_GAMES needs a line in each map.
 */

/** Short names of each game's levels, in the order of SOLO_RULES' `levels`. */
export const SOLO_LEVEL_NAMES: Record<SoloResultGameId, Record<string, MessageDescriptor>> = {
  snake: { classic: msg`Classic`, easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
  sudoku: { easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard`, master: msg`Master` },
  solitaire: { 1: msg`1 card`, 3: msg`3 cards` },
  '2048': {},
  fifteen: {},
  blocks: { easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
  blockpuzzle: { 8: msg`8×8`, 9: msg`9×9`, 10: msg`10×10` },
  brickbreaker: { easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
  mole: { lives: msg`Three lives`, easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
};

/** What a score counts, for the games whose record is a score. */
const SCORE_UNITS: Record<SoloResultGameId, ((n: number) => string) | null> = {
  snake: (n) => plural(n, { one: '# fruit', other: '# fruits' }),
  sudoku: null,
  solitaire: null,
  '2048': null,
  fifteen: null,
  blocks: (n) => plural(n, { one: '# point', other: '# points' }),
  blockpuzzle: (n) => plural(n, { one: '# point', other: '# points' }),
  brickbreaker: (n) => plural(n, { one: '# point', other: '# points' }),
  mole: (n) => plural(n, { one: '# point', other: '# points' }),
};

/** What a record is, for the games whose score needs saying. */
export const RECORD_HINTS: Partial<Record<SoloResultGameId, MessageDescriptor>> = {
  '2048': msg`The biggest tile made in a game.`,
};

/** Name of the record column, for the games whose score needs saying. */
export const RECORD_COLUMNS: Partial<Record<SoloResultGameId, MessageDescriptor>> = {
  '2048': msg`Tile`,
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
