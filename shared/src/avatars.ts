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
  /** Ids of completed missions (none yet: ready for the missions system). */
  missions: readonly string[];
}

export type Unlock =
  | { kind: 'free' }
  | { kind: 'games'; count: number }
  | { kind: 'wins'; count: number }
  | { kind: 'playtime'; minutes: number }
  /** Completing a mission; `label` is shown to players until they do. */
  | { kind: 'mission'; missionId: string; label: string };

export type AvatarTheme = 'dadi' | 'carte' | 'trofei' | 'mascotte' | 'animali';

export interface AvatarDef<Id extends string = string> {
  id: Id;
  /** Shown to players (Italian). */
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
  def('dado', 'Dado', 'dadi', free),
  def('cuori', 'Cuori', 'carte', free),
  def('gatto', 'Gatto', 'animali', free),
  def('cane', 'Cane', 'animali', free),
  def('stella', 'Stella', 'trofei', free),
  // Games played.
  def('pulcino', 'Pulcino', 'animali', { kind: 'games', count: 5 }),
  def('fiori', 'Fiori', 'carte', { kind: 'games', count: 10 }),
  def('jolly', 'Jolly', 'carte', { kind: 'games', count: 25 }),
  def('quadri', 'Quadri', 'carte', { kind: 'games', count: 50 }),
  def('picche', 'Picche', 'carte', { kind: 'games', count: 100 }),
  def('lupo', 'Lupo', 'animali', { kind: 'games', count: 150 }),
  def('corona', 'Corona', 'trofei', { kind: 'games', count: 250 }),
  // Wins.
  def('medaglia', 'Medaglia', 'trofei', { kind: 'wins', count: 10 }),
  def('criceto', 'Criceto', 'animali', { kind: 'wins', count: 25 }),
  def('coccarda', 'Coccarda', 'trofei', { kind: 'wins', count: 50 }),
  def('aquila', 'Aquila', 'animali', { kind: 'wins', count: 75 }),
  def('trofeo', 'Trofeo', 'trofei', { kind: 'wins', count: 100 }),
  // Time played.
  def('coniglio', 'Coniglio', 'animali', { kind: 'playtime', minutes: 30 }),
  def('delfino', 'Delfino', 'animali', { kind: 'playtime', minutes: 60 }),
  def('uccellino', 'Uccellino', 'animali', { kind: 'playtime', minutes: 2 * 60 }),
  def('tartaruga', 'Tartaruga', 'animali', { kind: 'playtime', minutes: 5 * 60 }),
  def('robot', 'Robot', 'mascotte', { kind: 'playtime', minutes: 10 * 60 }),
  def('fantasma', 'Fantasma', 'mascotte', { kind: 'playtime', minutes: 24 * 60 }),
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

/** `90` -> "1 ora e 30 minuti". */
export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = h === 1 ? '1 ora' : `${h} ore`;
  const mins = m === 1 ? '1 minuto' : `${m} minuti`;
  return h === 0 ? mins : m === 0 ? hours : `${hours} e ${mins}`;
}

/** How to unlock, for players (Italian). */
export function unlockHint(unlock: Unlock): string {
  switch (unlock.kind) {
    case 'free':
      return 'Disponibile per tutti';
    case 'games':
      return `Gioca ${unlock.count} partite online`;
    case 'wins':
      return `Vinci ${unlock.count} partite online`;
    case 'playtime':
      return `Gioca online per ${formatMinutes(unlock.minutes)}`;
    case 'mission':
      return unlock.label;
  }
}
