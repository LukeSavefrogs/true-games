import { uniformFloat64 } from 'pure-rand/distribution/uniformFloat64';
import { xoroshiro128plus } from 'pure-rand/generator/xoroshiro128plus';

/** A number in [0, 1), like `Math.random` (the default everywhere). */
export type Rng = () => number;

/**
 * A random source that always gives the same numbers for the same seed
 * (pure-rand's xoroshiro128+): for tests and for games that must be
 * replayable.
 */
export function seededRng(seed: number): Rng {
  const generator = xoroshiro128plus(seed);
  return () => uniformFloat64(generator);
}

/**
 * One step of a random source whose whole state is a 32-bit number, for
 * games that keep it in their state (e.g. 2048, so an undone move plays the
 * same): a number in [0, 1) and the seed of the next step.
 */
export function seededStep(seed: number): [value: number, next: number] {
  const generator = xoroshiro128plus(seed);
  return [uniformFloat64(generator), generator.next()];
}

/** A whole number from 0 to `n - 1`. */
export const randomInt = (n: number, rng: Rng = Math.random) => Math.floor(rng() * n);

/** A random item of a list (undefined if it is empty). */
export const randomItem = <T>(list: readonly T[], rng: Rng = Math.random): T => list[randomInt(list.length, rng)];

/** A shuffled copy of a list (Fisher–Yates). */
export function shuffle<T>(list: readonly T[], rng: Rng = Math.random): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
