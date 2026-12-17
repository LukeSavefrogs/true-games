import { describe, expect, it } from 'vitest';
import { levelFor, levelProgress, levelThreshold, pointsFor } from './points';

describe('points', () => {
  it('scales with the game duration between 1 and 30 minutes', () => {
    expect([pointsFor('win', 0), pointsFor('win', 60), pointsFor('win', 1800), pointsFor('win', 7200)]).toEqual([
      2, 2, 50, 50,
    ]);
    expect([pointsFor('draw', 60), pointsFor('draw', 1800)]).toEqual([1, 25]);
    expect([pointsFor('loss', 60), pointsFor('loss', 1800)]).toEqual([0, 10]);
    expect(pointsFor('win', 930)).toBe(26);
  });

  it('never decreases with a longer game', () => {
    for (const outcome of ['win', 'draw', 'loss'] as const) {
      for (let s = 0; s < 2000; s++) expect(pointsFor(outcome, s + 1)).toBeGreaterThanOrEqual(pointsFor(outcome, s));
    }
  });
});

describe('levels', () => {
  it('needs more points for each level', () => {
    expect([0, 24, 25, 99, 100, 400, 2025].map(levelFor)).toEqual([1, 1, 2, 2, 3, 5, 10]);
    const steps = [1, 2, 3, 4].map((l) => levelThreshold(l + 1) - levelThreshold(l));
    expect(steps).toEqual([25, 75, 125, 175]);
  });

  it('puts every total within its level', () => {
    for (let p = 0; p < 100_000; p += 13) {
      const l = levelFor(p);
      expect(levelThreshold(l)).toBeLessThanOrEqual(p);
      expect(levelThreshold(l + 1)).toBeGreaterThan(p);
    }
  });

  it('reports the progress to the next level', () => {
    expect(levelProgress(130)).toEqual({ level: 3, current: 30, needed: 125 });
  });
});
