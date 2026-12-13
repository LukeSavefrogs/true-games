import type { CatalogPrefs } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { tError } from '../i18n';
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

// Bumped on every star toggle: a load that started before it is stale.
let version = 0;
// Toggles are sent one at a time, so the server applies them in order.
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;

export async function loadCatalogPrefs() {
  const started = version;
  const res = await request((s) => s.emitWithAck('catalog:prefs'));
  if (res.ok && started === version && pending === 0) set(res.prefs);
}

socket.on('connect', () => void loadCatalogPrefs());

/** Stars or unstars a game right away; reloads the saved state if the server refuses. */
export function toggleFavorite(gameId: string): Promise<string | null> {
  const base = prefs ?? { favorites: [], plays: {} };
  const favorite = !base.favorites.includes(gameId);
  const others = base.favorites.filter((id) => id !== gameId);
  version++;
  set({ ...base, favorites: favorite ? [...others, gameId] : others });
  pending++;
  const send = queue.then(async () => {
    const res = await request((s) => s.emitWithAck('catalog:favorite', { gameId, favorite }));
    pending--;
    if (res.ok) return null;
    version++;
    void loadCatalogPrefs();
    return tError(res);
  });
  queue = send;
  return send;
}
