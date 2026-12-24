import { msg } from './i18n';

/*
 * Titles and avatar frames, unlocked by reaching a level (see ./points.ts).
 * Every milestone gives one of each; players wear any unlocked title with any
 * unlocked frame. Ids are stored in the database: to rename one, add it to `legacy.ts`; never reuse one.
 */

/** Levels that unlock a title and a frame. */
export const REWARD_LEVELS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000] as const;

export interface RewardDef<Id extends string = string> {
  id: Id;
  /** Shown to players: Italian, translated by the client. */
  name: string;
  /** Level that unlocks it. */
  level: number;
}

const def = <const Id extends string>(id: Id, name: string, level: number): RewardDef<Id> => ({ id, name, level });

export const TITLES = [
  def('apprentice', msg('Apprendista'), 5),
  def('challenger', msg('Sfidante'), 10),
  def('veteran', msg('Veterano'), 25),
  def('strategist', msg('Stratega'), 50),
  def('champion', msg('Campione'), 100),
  def('master', msg('Maestro'), 250),
  def('grandmaster', msg('Gran Maestro'), 500),
  def('legend', msg('Leggenda'), 1000),
  def('myth', msg('Mito'), 2500),
  def('immortal', msg('Immortale'), 5000),
] as const;

export const FRAMES = [
  def('wood', msg('Legno'), 5),
  def('bronze', msg('Bronzo'), 10),
  def('silver', msg('Argento'), 25),
  def('gold', msg('Oro'), 50),
  def('emerald', msg('Smeraldo'), 100),
  def('sapphire', msg('Zaffiro'), 250),
  def('ruby', msg('Rubino'), 500),
  def('amethyst', msg('Ametista'), 1000),
  def('diamond', msg('Diamante'), 2500),
  def('cosmos', msg('Cosmo'), 5000),
] as const;

export type TitleId = (typeof TITLES)[number]['id'];
export type FrameId = (typeof FRAMES)[number]['id'];

export const getTitle = (id: string | null | undefined) => TITLES.find((t) => t.id === id);
export const getFrame = (id: string | null | undefined) => FRAMES.find((f) => f.id === id);

/** True once `level` reaches the reward's milestone. */
export const isRewardUnlocked = (reward: RewardDef, level: number) => level >= reward.level;

/** Next milestone after `level`, null past the last one. */
export const nextRewardLevel = (level: number): number | null => REWARD_LEVELS.find((l) => l > level) ?? null;

/** Milestones reached at `level`: 0 before the first, up to 10. */
export const rewardTier = (level: number) => REWARD_LEVELS.filter((l) => l <= level).length;
