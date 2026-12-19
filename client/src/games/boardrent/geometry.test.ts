import { describe, expect, it } from 'vitest';
import { squareCell, squareCenter, walkPath } from './geometry';

describe('Board Rent board', () => {
  it('goes around the border, one square at a time', () => {
    const cells = Array.from({ length: 40 }, (_, i) => squareCell(i));
    expect(new Set(cells.map((c) => `${c.col},${c.row}`)).size).toBe(40);
    cells.forEach((c, i) => {
      const next = cells[(i + 1) % 40];
      expect(Math.abs(c.col - next.col) + Math.abs(c.row - next.row)).toBe(1);
      expect([1, 11].includes(c.col) || [1, 11].includes(c.row)).toBe(true);
    });
  });

  it('has the corners in the corners', () => {
    expect([0, 10, 20, 30].map(squareCell)).toEqual([
      { col: 11, row: 11 },
      { col: 1, row: 11 },
      { col: 1, row: 1 },
      { col: 11, row: 1 },
    ]);
    expect(squareCenter(20)).toEqual({ x: 6.25, y: 6.25 });
    expect(squareCenter(0)).toEqual({ x: 93.75, y: 93.75 });
  });

  it('walks over the start', () => {
    expect(walkPath(38, 2)).toEqual([39, 0, 1, 2]);
    expect(walkPath(5, 5)).toEqual([]);
  });
});
