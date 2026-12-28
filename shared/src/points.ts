export type Outcome = 'win' | 'draw' | 'loss';

/*
 * Points of an online game scale with how long it was actually played:
 * from `min` for games up to SHORT_GAME_SECONDS to `max` for games of
 * LONG_GAME_SECONDS or more, linearly in between.
 */

/** Points for a game up to 1 minute (min) and for one of 30 minutes or more (max). */
export const POINTS: Record<Outcome, { min: number; max: number }> = {
  win: { min: 2, max: 50 },
  draw: { min: 1, max: 25 },
  loss: { min: 0, max: 10 },
};

export const SHORT_GAME_SECONDS = 60;
export const LONG_GAME_SECONDS = 30 * 60;

/**
 * Anti-AFK: with no move for this long, the game clock pauses until the
 * next move, so a game left open doesn't earn points (or play time).
 */
export const IDLE_SECONDS = 2 * 60;

/** Points of everyone for each turn, in the modes that don't count the time (see `points` in ./game.ts). */
export const TURN_POINTS = 5;

/** Points earned with `outcome` in a game actively played for `seconds`. */
export function pointsFor(outcome: Outcome, seconds: number): number {
  const { min, max } = POINTS[outcome];
  const t = Math.min(Math.max(seconds, SHORT_GAME_SECONDS), LONG_GAME_SECONDS);
  // Integer math, as in the migration that converted the old results.
  return (
    min + Math.floor(((max - min) * (Math.floor(t) - SHORT_GAME_SECONDS)) / (LONG_GAME_SECONDS - SHORT_GAME_SECONDS))
  );
}

/*
 * Levels never end: reaching level L takes LEVEL_STEP * (L - 1)² points in
 * total, so each level costs 2 * LEVEL_STEP more than the previous one
 * (25, 75, 125, … points).
 */
export const LEVEL_STEP = 25;

/** Total points needed to reach `level` (1 for everyone). */
export function levelThreshold(level: number): number {
  return LEVEL_STEP * (level - 1) ** 2;
}

/** Level reached with `points` in total. */
export function levelFor(points: number): number {
  let level = Math.floor(Math.sqrt(Math.max(points, 0) / LEVEL_STEP)) + 1;
  // Guard against floating point errors around the thresholds.
  while (levelThreshold(level) > points) level--;
  while (levelThreshold(level + 1) <= points) level++;
  return Math.max(level, 1);
}

export interface LevelProgress {
  level: number;
  /** Points earned within the current level. */
  current: number;
  /** Points needed to go from this level to the next one. */
  needed: number;
}

export function levelProgress(points: number): LevelProgress {
  const level = levelFor(points);
  const from = levelThreshold(level);
  return { level, current: points - from, needed: levelThreshold(level + 1) - from };
}
