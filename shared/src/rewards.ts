import { msg } from './i18n';

/*
 * Avatar frames, unlocked by reaching a level (see ./points.ts): one per
 * milestone. Ids are stored in the database: never rename or reuse one.
 */

/** Levels that unlock a frame. */
export const REWARD_LEVELS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000] as const;

export interface RewardDef<Id extends string = string> {
  id: Id;
  /** Shown to players: in English, translated by the client. */
  name: string;
  /** Level that unlocks it. */
  level: number;
}

const def = <const Id extends string>(id: Id, name: string, level: number): RewardDef<Id> => ({ id, name, level });

export const FRAMES = [
  def('wood', msg('Wood'), 5),
  def('bronze', msg('Bronze'), 10),
  def('silver', msg('Silver'), 25),
  def('gold', msg('Gold'), 50),
  def('emerald', msg('Emerald'), 100),
  def('sapphire', msg('Sapphire'), 250),
  def('ruby', msg('Ruby'), 500),
  def('amethyst', msg('Amethyst'), 1000),
  def('diamond', msg('Diamond'), 2500),
  def('cosmos', msg('Cosmos'), 5000),
] as const;

export type FrameId = (typeof FRAMES)[number]['id'];

export const getFrame = (id: string | null | undefined) => FRAMES.find((f) => f.id === id);

/** True once `level` reaches the reward's milestone. */
export const isRewardUnlocked = (reward: RewardDef, level: number) => level >= reward.level;

/** The frame of the highest milestone passed going from level `before` to `after`, null if none. */
export function frameGained(before: number, after: number): FrameId | null {
  const tier = rewardTier(after);
  return tier > rewardTier(before) ? (FRAMES[tier - 1]?.id ?? null) : null;
}

/** Next milestone after `level`, null past the last one. */
export const nextRewardLevel = (level: number): number | null => REWARD_LEVELS.find((l) => l > level) ?? null;

/** Milestones reached at `level`: 0 before the first, up to 10. */
export const rewardTier = (level: number) => REWARD_LEVELS.filter((l) => l <= level).length;
