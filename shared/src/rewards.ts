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
  /** Shown to players: Italian, translated by the client. */
  name: string;
  /** Level that unlocks it. */
  level: number;
}

const def = <const Id extends string>(id: Id, name: string, level: number): RewardDef<Id> => ({ id, name, level });

export const TITLES = [
  def('apprendista', msg('Apprendista'), 5),
  def('sfidante', msg('Sfidante'), 10),
  def('veterano', msg('Veterano'), 25),
  def('stratega', msg('Stratega'), 50),
  def('campione', msg('Campione'), 100),
  def('maestro', msg('Maestro'), 250),
  def('gran-maestro', msg('Gran Maestro'), 500),
  def('leggenda', msg('Leggenda'), 1000),
  def('mito', msg('Mito'), 2500),
  def('immortale', msg('Immortale'), 5000),
] as const;

export const FRAMES = [
  def('legno', msg('Legno'), 5),
  def('bronzo', msg('Bronzo'), 10),
  def('argento', msg('Argento'), 25),
  def('oro', msg('Oro'), 50),
  def('smeraldo', msg('Smeraldo'), 100),
  def('zaffiro', msg('Zaffiro'), 250),
  def('rubino', msg('Rubino'), 500),
  def('ametista', msg('Ametista'), 1000),
  def('diamante', msg('Diamante'), 2500),
  def('cosmo', msg('Cosmo'), 5000),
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
