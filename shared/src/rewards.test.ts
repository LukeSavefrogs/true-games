import { describe, expect, it } from 'vitest';
import { FRAMES, REWARD_LEVELS, frameGained, getFrame, isRewardUnlocked, nextRewardLevel, rewardTier } from './rewards';

describe('level rewards', () => {
  it('gives one frame at each milestone', () => {
    expect(FRAMES.map((f) => f.level)).toEqual([...REWARD_LEVELS]);
  });

  it('has unique ids', () => {
    const ids = FRAMES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('unlocks a reward from its level on', () => {
    const silver = getFrame('silver')!;
    expect(isRewardUnlocked(silver, 24)).toBe(false);
    expect(isRewardUnlocked(silver, 25)).toBe(true);
    expect(getFrame('gold')?.level).toBe(50);
    expect(getFrame('chess')).toBeUndefined();
  });

  it('finds the next milestone', () => {
    expect(nextRewardLevel(1)).toBe(5);
    expect(nextRewardLevel(5)).toBe(10);
    expect(nextRewardLevel(4999)).toBe(5000);
    expect(nextRewardLevel(5000)).toBeNull();
  });

  it('gives the frame of the highest milestone just passed', () => {
    expect(frameGained(4, 5)).toBe('wood');
    expect(frameGained(4, 30)).toBe('silver');
    expect(frameGained(1, 4)).toBeNull();
    expect(frameGained(5, 9)).toBeNull();
    expect(frameGained(6000, 7000)).toBeNull();
  });

  it('counts the milestones reached', () => {
    expect([1, 4, 5, 24, 25, 4999, 5000, 9000].map(rewardTier)).toEqual([0, 0, 1, 2, 3, 9, 10, 10]);
  });
});
