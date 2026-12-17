import { afterEach, describe, expect, it, vi } from 'vitest';
import { varyCpuPause } from './cpuTiming';

describe('varyCpuPause', () => {
  afterEach(() => vi.restoreAllMocks());

  it('stays between the shorter and the longer bound', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(varyCpuPause(1000, 30, 50)).toBe(700);
    vi.spyOn(Math, 'random').mockReturnValue(0.999999);
    expect(varyCpuPause(1000, 30, 50)).toBe(1500);
  });

  it('keeps the pause as it is with no variation', () => {
    expect(varyCpuPause(1600, 0, 0)).toBe(1600);
  });

  it('defaults to 20% either way', () => {
    for (let i = 0; i < 50; i++) {
      const ms = varyCpuPause(1000);
      expect(ms).toBeGreaterThanOrEqual(800);
      expect(ms).toBeLessThanOrEqual(1200);
    }
  });
});
