import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { randomInt, randomItem, seededRng, seededStep, shuffle } from './random';

describe('random', () => {
  it('gives the same numbers for the same seed', () => {
    const a = seededRng(42);
    const b = seededRng(42);
    const values = Array.from({ length: 20 }, () => a());
    expect(Array.from({ length: 20 }, () => b())).toEqual(values);
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new Set(values).size).toBe(20);
  });

  it('chains seeds that fit in a number', () => {
    const [v1, s1] = seededStep(7);
    expect(seededStep(7)).toEqual([v1, s1]);
    expect(Number.isInteger(s1)).toBe(true);
    expect(seededStep(s1)[0]).not.toBe(v1);
  });

  it('keeps whole numbers and items in range', () => {
    const rng = seededRng(1);
    for (let i = 0; i < 1000; i++) {
      const n = randomInt(6, rng);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(6);
    }
    expect(['a', 'b', 'c']).toContain(randomItem(['a', 'b', 'c'], rng));
  });

  it('shuffles a copy, losing nothing', () => {
    const list = Array.from({ length: 40 }, (_, i) => i);
    const out = shuffle(list, seededRng(3));
    expect(out).not.toEqual(list);
    expect([...out].sort((a, b) => a - b)).toEqual(list);
    expect(list[0]).toBe(0);
    expect(shuffle(list, seededRng(3))).toEqual(out);
  });

  it('shuffles any list into a permutation, for any seed', () => {
    fc.assert(
      fc.property(fc.array(fc.integer()), fc.integer(), (list, seed) => {
        const before = [...list];
        const out = shuffle(list, seededRng(seed));
        expect(list).toEqual(before);
        expect([...out].sort((a, b) => a - b)).toEqual([...list].sort((a, b) => a - b));
      }),
    );
  });

  it('keeps whole numbers in range, for any seed and size', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.integer(), (n, seed) => {
        const rng = seededRng(seed);
        for (let i = 0; i < 20; i++) {
          const v = randomInt(n, rng);
          expect(Number.isInteger(v) && v >= 0 && v < n).toBe(true);
        }
      }),
    );
  });

  it('chains seededStep for any seed', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const [value, next] = seededStep(seed);
        expect(value >= 0 && value < 1).toBe(true);
        expect(Number.isInteger(next)).toBe(true);
        expect(seededStep(seed)).toEqual([value, next]);
      }),
    );
  });
});
