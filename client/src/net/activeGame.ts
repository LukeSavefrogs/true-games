import type { GameId } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { setPlaying } from './friends';
import { leaveRoom } from './socket';

/*
 * The online game you are playing, kept while you look at other pages (e.g.
 * the leaderboard) so you can go back to it: only leaving it on purpose
 * interrupts it. Kept per tab, so reloading the page doesn't lose it.
 */

export interface ActiveGame {
  code: string;
  gameId: GameId;
}

const KEY = 'veroplay:active-game';

function load(): ActiveGame | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ActiveGame | null;
  } catch {
    return null;
  }
}

let state = load();
const listeners = new Set<() => void>();
// Invites wait while you play, on every page.
setPlaying(!!state);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const currentActiveGame = () => state;
export const useActiveGame = () => useSyncExternalStore(subscribe, () => state);

export function setActiveGame(next: ActiveGame | null) {
  if (state?.code === next?.code && state?.gameId === next?.gameId) return;
  state = next;
  if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
  else sessionStorage.removeItem(KEY);
  setPlaying(!!next);
  for (const l of listeners) l();
}

/** Leaves your room on purpose, even in the middle of a game. */
export function leaveGame() {
  setActiveGame(null);
  leaveRoom();
}

/** Leaves your room when you go elsewhere, unless you are playing a game in it. */
export function leaveIdleRoom() {
  if (!state) leaveRoom();
}
