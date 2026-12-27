import { describe, expect, it } from 'vitest';
import { onlinePlayerCounts } from './registry';

describe('onlinePlayerCounts', () => {
  it('skips the counts the rules refuse', () => {
    expect(onlinePlayerCounts('briscola')).toEqual([2, 4]);
    expect(onlinePlayerCounts('scartino')).toEqual([2, 3, 4, 5, 6]);
  });
});
