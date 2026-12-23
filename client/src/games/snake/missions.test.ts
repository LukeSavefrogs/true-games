import { describe, expect, it } from 'vitest';
import {
  addSnakeGame,
  emptySnakeStats,
  newlyDone,
  parseSnakeStats,
  SNAKE_MISSIONS,
  snakeProgress,
  unlockedSkins,
} from './missions';
import { SNAKE_SKINS } from './skins';

const noPotions = { potions: 0, crossings: 0 };

describe('Snake missions', () => {
  it('unlock every skin but the first, once each, in the skins order', () => {
    expect(SNAKE_MISSIONS.map((m) => m.skin)).toEqual(SNAKE_SKINS.slice(1).map((s) => s.id));
  });

  it('count games, fruits, best scores and the longest game', () => {
    let stats = emptySnakeStats();
    stats = addSnakeGame(stats, { speed: 'hard', eaten: 12, seconds: 40, ...noPotions });
    stats = addSnakeGame(stats, { speed: 'classic', eaten: 30, seconds: 130, ...noPotions });
    expect(stats).toEqual({
      games: 2,
      fruits: 42,
      best: { classic: 30, easy: 0, medium: 0, hard: 12 },
      longest: 130,
      ...noPotions,
    });
    expect(snakeProgress(stats, { kind: 'best', count: 25 })).toEqual({ value: 25, target: 25, done: true });
    expect(snakeProgress(stats, { kind: 'best', count: 30, speed: 'hard' })).toEqual({
      value: 12,
      target: 30,
      done: false,
    });
    expect(snakeProgress(stats, { kind: 'survive', seconds: 120, ...noPotions }).done).toBe(true);
  });

  it('count the shield potions and the crossings of a single game', () => {
    const game = { speed: 'easy', eaten: 1, seconds: 10 } as const;
    let stats = addSnakeGame(emptySnakeStats(), { ...game, potions: 2, crossings: 0 });
    stats = addSnakeGame(stats, { ...game, potions: 1, crossings: 4 });
    expect(stats).toMatchObject({ potions: 2, crossings: 4 });
    expect([...unlockedSkins(stats)].sort()).toEqual(['berry', 'candy', 'mint']);
    expect(snakeProgress(stats, { kind: 'potions', count: 3 })).toEqual({ value: 2, target: 3, done: false });
  });

  it('give the default skin and those of the missions done', () => {
    const stats = addSnakeGame(emptySnakeStats(), { speed: 'easy', eaten: 26, seconds: 60, ...noPotions });
    expect([...unlockedSkins(stats)].sort()).toEqual(['lavender', 'mint']);
  });

  it('tell which missions a game completed', () => {
    const before = { ...emptySnakeStats(), games: 4, fruits: 90 };
    const after = addSnakeGame(before, { speed: 'medium', eaten: 10, seconds: 30, ...noPotions });
    expect(newlyDone(before, after).map((m) => m.id)).toEqual(['games-5', 'fruits-100']);
    expect(newlyDone(after, after)).toEqual([]);
  });

  it('read back broken or old saves as zeros', () => {
    expect(parseSnakeStats(null)).toEqual(emptySnakeStats());
    expect(parseSnakeStats('{oops')).toEqual(emptySnakeStats());
    expect(parseSnakeStats('{"games":3,"fruits":-2,"best":{"hard":"x","easy":7}}')).toEqual({
      ...emptySnakeStats(),
      games: 3,
      best: { classic: 0, easy: 7, medium: 0, hard: 0 },
    });
  });
});
