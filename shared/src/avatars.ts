import { msg } from './i18n';

/*
 * Profile avatars: 5 free for everyone, the others unlocked by playing.
 * The catalogue lives here so the client shows the same rules the server
 * enforces. Ids are stored in the database: never rename or reuse one.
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

export type AvatarTheme = 'dadi' | 'carte' | 'trofei' | 'mascotte' | 'animali';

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
  def('dado', msg('Dado'), 'dadi', free),
  def('cuori', msg('Cuori'), 'carte', free),
  def('gatto', msg('Gatto'), 'animali', free),
  def('cane', msg('Cane'), 'animali', free),
  def('stella', msg('Stella'), 'trofei', free),
  // Games played.
  def('pulcino', msg('Pulcino'), 'animali', { kind: 'games', count: 5 }),
  def('fiori', msg('Fiori'), 'carte', { kind: 'games', count: 10 }),
  def('jolly', msg('Jolly'), 'carte', { kind: 'games', count: 25 }),
  def('quadri', msg('Quadri'), 'carte', { kind: 'games', count: 50 }),
  def('picche', msg('Picche'), 'carte', { kind: 'games', count: 100 }),
  def('lupo', msg('Lupo'), 'animali', { kind: 'games', count: 150 }),
  def('corona', msg('Corona'), 'trofei', { kind: 'games', count: 250 }),
  // Wins.
  def('medaglia', msg('Medaglia'), 'trofei', { kind: 'wins', count: 10 }),
  def('criceto', msg('Criceto'), 'animali', { kind: 'wins', count: 25 }),
  def('coccarda', msg('Coccarda'), 'trofei', { kind: 'wins', count: 50 }),
  def('aquila', msg('Aquila'), 'animali', { kind: 'wins', count: 75 }),
  def('trofeo', msg('Trofeo'), 'trofei', { kind: 'wins', count: 100 }),
  // Time played.
  def('coniglio', msg('Coniglio'), 'animali', { kind: 'playtime', minutes: 30 }),
  def('delfino', msg('Delfino'), 'animali', { kind: 'playtime', minutes: 60 }),
  def('uccellino', msg('Uccellino'), 'animali', { kind: 'playtime', minutes: 2 * 60 }),
  def('tartaruga', msg('Tartaruga'), 'animali', { kind: 'playtime', minutes: 5 * 60 }),
  def('robot', msg('Robot'), 'mascotte', { kind: 'playtime', minutes: 10 * 60 }),
  def('fantasma', msg('Fantasma'), 'mascotte', { kind: 'playtime', minutes: 24 * 60 }),
  // Advanced missions.
  def('fulmine', msg('Fulmine'), 'trofei', { kind: 'mission', missionId: 'fast-3' }),
  def('razzo', msg('Razzo'), 'mascotte', { kind: 'mission', missionId: 'fast-all' }),
  def('gufo', msg('Gufo'), 'animali', { kind: 'mission', missionId: 'masters-3' }),
  def('drago', msg('Drago'), 'animali', { kind: 'mission', missionId: 'dailies-30' }),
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

