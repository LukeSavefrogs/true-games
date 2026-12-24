import { OCA_SQUARES } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { OCA_CELLS, OCA_STEP } from './geometry';

describe('oca board geometry', () => {
  it('draws every square of the track', () => {
    expect(OCA_CELLS).toHaveLength(63);
  });

  it('puts each ladder between neighboring squares of two turns', () => {
    for (const [from, sq] of Object.entries(OCA_SQUARES)) {
      if (sq.kind !== 'ladder') continue;
      const [a, b] = [OCA_CELLS[Number(from)].c, OCA_CELLS[sq.to].c];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(OCA_STEP * 1.25);
    }
  });
});
