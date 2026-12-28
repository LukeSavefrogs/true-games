import { msg } from './i18n';

/*
 * Titles and avatar frames, unlocked by reaching a level (see ./points.ts).
 * Every milestone gives one of each; players wear any unlocked title with any
 * unlocked frame. Ids are stored in the database: never rename or reuse one.
 */

/** Levels that unlock a title and a frame. */
export const REWARD_LEVELS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000] as const;

export interface RewardDef<Id extends string = string> {
  id: Id;
  /** Shown to players: in English, translated by the client. */
  name: string;
  /** Level that unlocks it. */
  level: number;
}

const def = <const Id extends string>(id: Id, name: string, level: number): RewardDef<Id> => ({ id, name, level });

export const TITLES = [
  def('apprentice', msg('Apprentice'), 5),
  def('challenger', msg('Challenger'), 10),
  def('veteran', msg('Veteran'), 25),
  def('strategist', msg('Strategist'), 50),
  def('champion', msg('Champion'), 100),
  def('master', msg('Maestro'), 250),
  def('grandmaster', msg('Grandmaster'), 500),
  def('legend', msg('Legend'), 1000),
  def('myth', msg('Myth'), 2500),
  def('immortal', msg('Immortal'), 5000),
] as const;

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

export type TitleId = (typeof TITLES)[number]['id'];
export type FrameId = (typeof FRAMES)[number]['id'];

export const getTitle = (id: string | null | undefined) => TITLES.find((t) => t.id === id);
export const getFrame = (id: string | null | undefined) => FRAMES.find((f) => f.id === id);

/** True once `level` reaches the reward's milestone. */
export const isRewardUnlocked = (reward: RewardDef, level: number) => level >= reward.level;

/** The title and frame of the highest milestone passed going from level `before` to `after`, null if none. */
export function rewardsGained(before: number, after: number): { title: TitleId; frame: FrameId } | null {
  const tier = rewardTier(after);
  const title = TITLES[tier - 1];
  const frame = FRAMES[tier - 1];
  return title && frame && tier > rewardTier(before) ? { title: title.id, frame: frame.id } : null;
}

/** Next milestone after `level`, null past the last one. */
export const nextRewardLevel = (level: number): number | null => REWARD_LEVELS.find((l) => l > level) ?? null;

/** Milestones reached at `level`: 0 before the first, up to 10. */
export const rewardTier = (level: number) => REWARD_LEVELS.filter((l) => l <= level).length;
