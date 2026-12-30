import { expect, it } from 'vitest';
import { turnRing } from './turnRing';

const all = (n: number) => Array<boolean>(n).fill(true);
const now = (r: ReturnType<typeof turnRing>) => r.links.flatMap((l, i) => (l.now ? [i] : []));

it('goes round, below from right to left', () => {
  const r = turnRing(all(6), 0, 1);
  expect(r.areas).toEqual(['1 / 1', '1 / 3', '1 / 5', '3 / 5', '3 / 3', '3 / 1']);
  expect(r.links.map((l) => l.angle)).toEqual([0, 0, 90, 180, 180, -90]);
  expect(r.next).toBe(1);
  expect(now(r)).toEqual([0]);
});

it('turns the arrows with the direction', () => {
  const r = turnRing(all(4), 0, -1);
  expect(r.links.map((l) => l.angle)).toEqual([180, 270, 360, 90]);
  expect(r.next).toBe(3);
  expect(now(r)).toEqual([3]);
});

it('skips the players out of the game', () => {
  const r = turnRing([true, true, false, false, true], 1, 1);
  expect(r.next).toBe(4);
  expect(now(r)).toEqual([1, 2, 3]);
  expect(r.links.map((l) => l.through)).toEqual([false, true, true, false, false]);
  const back = turnRing([true, false, true, true], 2, -1);
  expect(back.next).toBe(0);
  expect(now(back)).toEqual([0, 1]);
  expect(back.links.map((l) => l.through)).toEqual([false, true, false, false]);
});

it('never puts two things in the same place', () => {
  for (let n = 3; n <= 8; n++) {
    const r = turnRing(all(n), 0, 1);
    const places = [...r.areas, ...r.links.map((l) => l.area)];
    expect(new Set(places).size).toBe(places.length);
  }
});

it('three stay in a line, with no way back', () => {
  const r = turnRing(all(3), 0, -1);
  expect(r.next).toBe(2);
  expect(r.links.map((l) => l.angle)).toEqual([180, 180]);
});

it('with five, the last one is under the first', () => {
  const r = turnRing(all(5), 0, 1);
  expect(r.areas.slice(3)).toEqual(['3 / 5', '3 / 1']);
  expect(r.links[3].area).toBe('3 / 2 / 4 / 5');
});
