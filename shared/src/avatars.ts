import { msg } from './i18n';

/*
 * Profile avatars: 5 free for everyone, the others unlocked by playing.
 * The catalogue lives here so the client shows the same rules the server
 * enforces. Ids are stored in the database: to rename one, add it to `legacy.ts`; never reuse one.
 */

/** What a player has done so far, the input of every unlock rule. */
export interface Progress {
  /** Online games played (results saved by the server). */
  games: number;
  wins: number;
  /** Total time spent in online games. */
  playSeconds: number;
  /** Ids of completed long-term missions (see ./missions.ts). */
  missions: readonly string[];
}

export type Unlock =
  | { kind: 'free' }
  | { kind: 'games'; count: number }
  | { kind: 'wins'; count: number }
  | { kind: 'playtime'; minutes: number }
  /** Completing a long-term mission (see ./missions.ts). */
  | { kind: 'mission'; missionId: string };

export type AvatarTheme = 'dice' | 'cards' | 'trophies' | 'mascots' | 'animals';

export interface AvatarDef<Id extends string = string> {
  id: Id;
  /** Shown to players: Italian, translated by the client. */
  name: string;
  theme: AvatarTheme;
  unlock: Unlock;
}

const def = <const Id extends string>(id: Id, name: string, theme: AvatarTheme, unlock: Unlock): AvatarDef<Id> => ({
  id,
  name,
  theme,
  unlock,
});
const free: Unlock = { kind: 'free' };

export const AVATARS = [
  // Base set, available from the start.
  def('die', msg('Dado'), 'dice', free),
  def('hearts', msg('Cuori'), 'cards', free),
  def('cat', msg('Gatto'), 'animals', free),
  def('dog', msg('Cane'), 'animals', free),
  def('star', msg('Stella'), 'trophies', free),
  // Games played.
  def('chick', msg('Pulcino'), 'animals', { kind: 'games', count: 5 }),
  def('clubs', msg('Fiori'), 'cards', { kind: 'games', count: 10 }),
  def('joker', msg('Jolly'), 'cards', { kind: 'games', count: 25 }),
  def('diamonds', msg('Quadri'), 'cards', { kind: 'games', count: 50 }),
  def('spades', msg('Picche'), 'cards', { kind: 'games', count: 100 }),
  def('wolf', msg('Lupo'), 'animals', { kind: 'games', count: 150 }),
  def('crown', msg('Corona'), 'trophies', { kind: 'games', count: 250 }),
  // Wins.
  def('medal', msg('Medaglia'), 'trophies', { kind: 'wins', count: 10 }),
  def('hamster', msg('Criceto'), 'animals', { kind: 'wins', count: 25 }),
  def('rosette', msg('Coccarda'), 'trophies', { kind: 'wins', count: 50 }),
  def('eagle', msg('Aquila'), 'animals', { kind: 'wins', count: 75 }),
  def('trophy', msg('Trofeo'), 'trophies', { kind: 'wins', count: 100 }),
  // Time played.
  def('rabbit', msg('Coniglio'), 'animals', { kind: 'playtime', minutes: 30 }),
  def('dolphin', msg('Delfino'), 'animals', { kind: 'playtime', minutes: 60 }),
  def('bird', msg('Uccellino'), 'animals', { kind: 'playtime', minutes: 2 * 60 }),
  def('turtle', msg('Tartaruga'), 'animals', { kind: 'playtime', minutes: 5 * 60 }),
  def('robot', msg('Robot'), 'mascots', { kind: 'playtime', minutes: 10 * 60 }),
  def('ghost', msg('Fantasma'), 'mascots', { kind: 'playtime', minutes: 24 * 60 }),
  // Advanced missions.
  def('lightning', msg('Fulmine'), 'trophies', { kind: 'mission', missionId: 'fast-3' }),
  def('rocket', msg('Razzo'), 'mascots', { kind: 'mission', missionId: 'fast-all' }),
  def('owl', msg('Gufo'), 'animals', { kind: 'mission', missionId: 'masters-3' }),
  def('dragon', msg('Drago'), 'animals', { kind: 'mission', missionId: 'dailies-30' }),
] as const;

export type AvatarId = (typeof AVATARS)[number]['id'];

export const isAvatarId = (id: unknown): id is AvatarId => AVATARS.some((a) => a.id === id);

export const getAvatar = (id: string | null | undefined) => AVATARS.find((a) => a.id === id);

/** How far the player is towards an unlock: `current` out of `target`. */
export function unlockProgress(unlock: Unlock, p: Progress): { current: number; target: number } {
  switch (unlock.kind) {
    case 'free':
      return { current: 1, target: 1 };
    case 'games':
      return { current: p.games, target: unlock.count };
    case 'wins':
      return { current: p.wins, target: unlock.count };
    case 'playtime':
      return { current: Math.floor(p.playSeconds / 60), target: unlock.minutes };
    case 'mission':
      return { current: p.missions.includes(unlock.missionId) ? 1 : 0, target: 1 };
  }
}

export function isUnlocked(unlock: Unlock, p: Progress) {
  const { current, target } = unlockProgress(unlock, p);
  return current >= target;
}
