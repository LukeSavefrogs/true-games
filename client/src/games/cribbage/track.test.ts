import { describe, expect, it } from 'vitest';
import { cribbageTrack, type Hole } from './track';

const distance = (a: Hole, b: Hole) => Math.hypot(a.x - b.x, a.y - b.y);

describe.each([61, 121])('the pegboard to %i points', (target) => {
  const track = cribbageTrack(target);
  const holes = [0, 1].flatMap((seat) => [
    track.start(seat),
    ...Array.from({ length: target }, (_, points) => track.hole(points, seat)),
  ]);

  it('keeps every hole inside, and apart from the others', () => {
    for (const [i, a] of holes.entries()) {
      expect(a.x).toBeGreaterThan(4);
      expect(a.y).toBeGreaterThan(4);
      expect(a.x).toBeLessThan(track.width - 4);
      expect(a.y).toBeLessThan(track.height - 4);
      for (const b of holes.slice(i + 1)) expect(distance(a, b)).toBeGreaterThan(7);
    }
  });

  it('goes on without jumps, to the same last hole', () => {
    for (const seat of [0, 1])
      for (let points = 1; points < target; points++)
        expect(distance(track.hole(points - 1, seat), track.hole(points, seat))).toBeLessThan(24);
    expect(track.hole(target, 0)).toEqual(track.hole(target, 1));
  });
});
