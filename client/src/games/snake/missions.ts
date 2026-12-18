import { SNAKE_SPEEDS, type SnakeSpeed } from '@veroplay/shared';
import type { SnakeSkinId } from './skins';

/*
 * Snake's own missions: kept on the device, apart from the profile's
 * missions, and with no points. Each one unlocks a skin.
 */

export interface SnakeStats {
  /** Games finished. */
  games: number;
  /** Fruits eaten in all games. */
  fruits: number;
  /** Most fruits eaten in one game, by speed. */
  best: Record<SnakeSpeed, number>;
  /** Longest game, in seconds of play. */
  longest: number;
  /** Most shield potions taken in one game. */
  potions: number;
  /** Most times the shield let the snake through its own body in one game. */
  crossings: number;
}

/** What a finished game adds to the stats. */
export interface SnakeGameResult {
  speed: SnakeSpeed;
  eaten: number;
  seconds: number;
  potions: number;
  crossings: number;
}

export type SnakeGoal =
  | { kind: 'games'; count: number }
  | { kind: 'fruits'; count: number }
  | { kind: 'best'; count: number; speed?: SnakeSpeed }
  | { kind: 'survive'; seconds: number }
  | { kind: 'potions'; count: number }
  | { kind: 'cross' };

export interface SnakeMission {
  id: string;
  goal: SnakeGoal;
  skin: SnakeSkinId;
}

/** From the easiest; the skins follow the same order. */
export const SNAKE_MISSIONS: readonly SnakeMission[] = [
  { id: 'games-5', goal: { kind: 'games', count: 5 }, skin: 'coral' },
  { id: 'fruits-100', goal: { kind: 'fruits', count: 100 }, skin: 'ocean' },
  { id: 'best-25', goal: { kind: 'best', count: 25 }, skin: 'lavender' },
  { id: 'survive-120', goal: { kind: 'survive', seconds: 120 }, skin: 'bee' },
  { id: 'potion-1', goal: { kind: 'potions', count: 1 }, skin: 'berry' },
  { id: 'cross-1', goal: { kind: 'cross' }, skin: 'candy' },
  { id: 'best-50', goal: { kind: 'best', count: 50 }, skin: 'tiger' },
  { id: 'fruits-500', goal: { kind: 'fruits', count: 500 }, skin: 'night' },
  { id: 'hard-30', goal: { kind: 'best', count: 30, speed: 'hard' }, skin: 'dragon' },
  { id: 'games-50', goal: { kind: 'games', count: 50 }, skin: 'ghost' },
  { id: 'potions-3', goal: { kind: 'potions', count: 3 }, skin: 'amethyst' },
  { id: 'best-100', goal: { kind: 'best', count: 100 }, skin: 'rainbow' },
  { id: 'fruits-2000', goal: { kind: 'fruits', count: 2000 }, skin: 'gold' },
];

export const emptySnakeStats = (): SnakeStats => ({
  games: 0,
  fruits: 0,
  best: { classic: 0, easy: 0, medium: 0, hard: 0 },
  longest: 0,
  potions: 0,
  crossings: 0,
});

/** The stats after a finished game. */
export function addSnakeGame(stats: SnakeStats, game: SnakeGameResult): SnakeStats {
  return {
    games: stats.games + 1,
    fruits: stats.fruits + game.eaten,
    best: { ...stats.best, [game.speed]: Math.max(stats.best[game.speed], game.eaten) },
    longest: Math.max(stats.longest, game.seconds),
    potions: Math.max(stats.potions, game.potions),
    crossings: Math.max(stats.crossings, game.crossings),
  };
}

/** How far a mission is: `value` out of `target`. */
export function snakeProgress(stats: SnakeStats, goal: SnakeGoal): { value: number; target: number; done: boolean } {
  let value: number;
  let target: number;
  switch (goal.kind) {
    case 'games':
      [value, target] = [stats.games, goal.count];
      break;
    case 'fruits':
      [value, target] = [stats.fruits, goal.count];
      break;
    case 'best':
      value = goal.speed ? stats.best[goal.speed] : Math.max(...SNAKE_SPEEDS.map((s) => stats.best[s]));
      target = goal.count;
      break;
    case 'survive':
      [value, target] = [stats.longest, goal.seconds];
      break;
    case 'potions':
      [value, target] = [stats.potions, goal.count];
      break;
    case 'cross':
      [value, target] = [stats.crossings, 1];
      break;
  }
  return { value: Math.min(value, target), target, done: value >= target };
}

/** Skins the player can use: the first one, and those of the missions done. */
export function unlockedSkins(stats: SnakeStats): Set<SnakeSkinId> {
  const done = SNAKE_MISSIONS.filter((m) => snakeProgress(stats, m.goal).done).map((m) => m.skin);
  return new Set<SnakeSkinId>(['mint', ...done]);
}

/** Missions done by the game that turned `before` into `after`. */
export const newlyDone = (before: SnakeStats, after: SnakeStats) =>
  SNAKE_MISSIONS.filter((m) => !snakeProgress(before, m.goal).done && snakeProgress(after, m.goal).done);

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** Stats read back from storage, whatever was saved (missing or broken fields count as 0). */
export function parseSnakeStats(raw: string | null): SnakeStats {
  const stats = emptySnakeStats();
  let saved: Partial<Record<keyof SnakeStats, unknown>>;
  try {
    saved = raw ? (JSON.parse(raw) as typeof saved) : {};
  } catch {
    return stats;
  }
  if (!saved || typeof saved !== 'object') return stats;
  const best = (saved.best ?? {}) as Partial<Record<SnakeSpeed, unknown>>;
  return {
    games: num(saved.games),
    fruits: num(saved.fruits),
    best: Object.fromEntries(SNAKE_SPEEDS.map((s) => [s, num(best[s])])) as Record<SnakeSpeed, number>,
    longest: num(saved.longest),
    potions: num(saved.potions),
    crossings: num(saved.crossings),
  };
}
