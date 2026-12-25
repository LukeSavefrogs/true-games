import { GOOSE_BOARDS, GOOSE_GOAL } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { DRAWINGS } from './art';
import { LAYOUTS, type ThemedBoardId } from './layouts';

describe.each(Object.keys(LAYOUTS) as ThemedBoardId[])('goose board %s', (id) => {
  const { cells } = LAYOUTS[id];

  it('draws every square inside the board, apart from the others', () => {
    expect(cells).toHaveLength(GOOSE_GOAL);
    for (const [i, { c }] of cells.entries()) {
      expect(c[0]).toBeGreaterThan(10);
      expect(c[0]).toBeLessThan(290);
      expect(c[1]).toBeGreaterThan(10);
      expect(c[1]).toBeLessThan(410);
      for (const other of cells.slice(i + 1)) {
        expect(Math.hypot(c[0] - other.c[0], c[1] - other.c[1])).toBeGreaterThan(20);
      }
    }
  });

  it('has a drawing for every special square and for its rule', () => {
    const { special, squares } = GOOSE_BOARDS[id];
    expect(DRAWINGS[special!]).toBeDefined();
    for (const { kind } of Object.values(squares)) expect(DRAWINGS[kind], kind).toBeDefined();
  });
});
