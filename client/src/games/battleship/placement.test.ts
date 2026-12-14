import { describe, expect, it } from 'vitest';
import { bowAt, rotatedBow } from './placement';

describe('bowAt', () => {
  it('puts the bow on the cell, or moves it back inside the grid', () => {
    expect(bowAt(23, 3, false)).toBe(23);
    expect(bowAt(29, 3, false)).toBe(27);
    expect(bowAt(92, 4, true)).toBe(62);
  });

  it('keeps the grabbed cell under the pointer', () => {
    expect(bowAt(25, 5, false, 2)).toBe(23);
    expect(bowAt(55, 3, true, 1)).toBe(45);
    expect(bowAt(1, 5, false, 3)).toBe(0);
  });
});

describe('rotatedBow', () => {
  const all = () => true;

  it('turns the ship around its bow when there is room', () => {
    expect(rotatedBow(23, 3, true, all)).toBe(23);
    expect(rotatedBow(23, 3, false, all)).toBe(23);
  });

  it('slides the ship back inside the grid', () => {
    // Horizontal on row 9, turned vertical: it goes up.
    expect(rotatedBow(92, 4, true, all)).toBe(62);
    // Vertical on column 8, turned horizontal: it goes left.
    expect(rotatedBow(8, 3, false, all)).toBe(7);
  });

  it('slides to the nearest free spot', () => {
    const blocked = new Set([43]);
    expect(rotatedBow(23, 3, true, (cells) => cells.every((c) => !blocked.has(c)))).toBe(13);
  });

  it('gives up when there is no room', () => {
    expect(rotatedBow(23, 3, true, () => false)).toBeNull();
  });
});
