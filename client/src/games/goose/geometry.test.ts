import { GOOSE_SQUARES } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { GOOSE_CELLS, GOOSE_STEP } from './geometry';

describe('goose board geometry', () => {
  it('draws every square of the track', () => {
    expect(GOOSE_CELLS).toHaveLength(63);
  });

  it('puts each ladder between neighboring squares of two turns', () => {
    for (const [from, sq] of Object.entries(GOOSE_SQUARES)) {
      if (sq.kind !== 'ladder') continue;
      const [a, b] = [GOOSE_CELLS[Number(from)].c, GOOSE_CELLS[sq.to].c];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(GOOSE_STEP * 1.25);
    }
  });
});
