import type { CatalogPrefs } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { request, socket } from './socket';

/*
 * Starred games and play counts of the current player (guest or account),
 * kept on the server. Reloaded on every (re)connection, so logging in or out
 * shows the new identity's favorites.
 */

let prefs: CatalogPrefs | null = null;
const listeners = new Set<() => void>();

function set(next: CatalogPrefs) {
  prefs = next;
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `null` until loaded (or if the server is unreachable). */
export const useCatalogPrefs = () => useSyncExternalStore(subscribe, () => prefs);

export async function loadCatalogPrefs() {
  const res = await request((s) => s.emitWithAck('catalog:prefs'));
  if (res.ok) set(res.prefs);
}

socket.on('connect', () => void loadCatalogPrefs());

/** Stars or unstars a game right away, and undoes it if the server refuses. */
export async function toggleFavorite(gameId: string): Promise<string | null> {
  const current = prefs ?? { favorites: [], plays: {} };
  const favorite = !current.favorites.includes(gameId);
  const apply = (on: boolean) => {
    const base = prefs ?? current;
    const others = base.favorites.filter((id) => id !== gameId);
    set({ ...base, favorites: on ? [...others, gameId] : others });
  };
  apply(favorite);
  const res = await request((s) => s.emitWithAck('catalog:favorite', { gameId, favorite }));
  if (res.ok) return null;
  apply(!favorite);
  return res.error;
}
