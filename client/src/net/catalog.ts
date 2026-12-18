import type { CatalogPrefs } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { tError } from '../i18n';
import { request, socket } from './socket';

/*
 * Starred games and play counts of the current player (guest or account), and
 * everyone's play counts, kept on the server. Reloaded on every (re)connection, so logging in or out
 * shows the new identity's favorites.
 */

let prefs: CatalogPrefs | null = null;
const listeners = new Set<() => void>();

function set(next: CatalogPrefs | null) {
  prefs = next;
  for (const l of listeners) l();
}

export function subscribeCatalogPrefs(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `null` until loaded (or if the server is unreachable). */
export const catalogPrefsNow = () => prefs;
export const useCatalogPrefs = () => useSyncExternalStore(subscribeCatalogPrefs, catalogPrefsNow);

// Bumped on every star toggle: a load that started before it is stale.
let version = 0;
// Toggles are sent one at a time, so the server applies them in order.
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;

// Until a first load succeeds with everyone's counts, it's tried again after these delays (ms),
// then every 30 s: opening the app may find the server or its database
// still waking up, and the loading screen waits for the favorites.
const RETRY_DELAYS = [2_000, 5_000, 10_000, 30_000];
let retries = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

export async function loadCatalogPrefs() {
  const started = version;
  const res = await request((s) => s.emitWithAck('catalog:prefs'));
  if (res.ok) {
    clearTimeout(retryTimer);
    retryTimer = undefined;
    if (started === version && pending === 0) set(res.prefs);
  }
  // Everyone's play counts may not be ready yet, after a restart of the server.
  if (prefs?.allPlays) {
    retries = 0;
    return;
  }
  const delay = RETRY_DELAYS[Math.min(retries, RETRY_DELAYS.length - 1)];
  if (retryTimer === undefined) {
    retries++;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      void loadCatalogPrefs();
    }, delay);
  }
}

socket.on('connect', () => void loadCatalogPrefs());
// The guest's favorites were shown: forget them until the account's arrive.
socket.on('session:stale', () => set(null));
// Back to the app (e.g. reopened from the recent apps): refresh what may be stale.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && socket.connected) void loadCatalogPrefs();
});

/** Stars or unstars a game right away; reloads the saved state if the server refuses. */
export function toggleFavorite(gameId: string): Promise<string | null> {
  const base = prefs ?? { favorites: [], plays: {}, allPlays: null };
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
