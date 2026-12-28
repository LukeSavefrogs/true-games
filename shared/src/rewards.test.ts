import { describe, expect, it } from 'vitest';
import {
  FRAMES,
  REWARD_LEVELS,
  TITLES,
  getFrame,
  getTitle,
  isRewardUnlocked,
  nextRewardLevel,
  rewardTier,
  rewardsGained,
} from './rewards';

describe('level rewards', () => {
  it('gives one title and one frame at each milestone', () => {
    expect(TITLES.map((t) => t.level)).toEqual([...REWARD_LEVELS]);
    expect(FRAMES.map((f) => f.level)).toEqual([...REWARD_LEVELS]);
  });

  it('has unique ids', () => {
    const ids = [...TITLES, ...FRAMES].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('unlocks a reward from its level on', () => {
    const veteran = getTitle('veteran')!;
    expect(isRewardUnlocked(veteran, 24)).toBe(false);
    expect(isRewardUnlocked(veteran, 25)).toBe(true);
    expect(getFrame('gold')?.level).toBe(50);
    expect(getFrame('chess')).toBeUndefined();
  });

  it('finds the next milestone', () => {
    expect(nextRewardLevel(1)).toBe(5);
    expect(nextRewardLevel(5)).toBe(10);
    expect(nextRewardLevel(4999)).toBe(5000);
    expect(nextRewardLevel(5000)).toBeNull();
  });

  it('gives the rewards of the highest milestone just passed', () => {
    expect(rewardsGained(4, 5)).toEqual({ title: 'apprentice', frame: 'wood' });
    expect(rewardsGained(4, 30)).toEqual({ title: 'veteran', frame: 'silver' });
    expect(rewardsGained(1, 4)).toBeNull();
    expect(rewardsGained(5, 9)).toBeNull();
    expect(rewardsGained(6000, 7000)).toBeNull();
  });

  it('counts the milestones reached', () => {
    expect([1, 4, 5, 24, 25, 4999, 5000, 9000].map(rewardTier)).toEqual([0, 0, 1, 2, 3, 9, 10, 10]);
  });
});
