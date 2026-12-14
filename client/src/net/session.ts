import { useSyncExternalStore } from 'react';
import { currentAccount, subscribeAccount } from './account';
import { catalogPrefsNow, subscribeCatalogPrefs } from './catalog';
import { socket } from './socket';

/*
 * Whether the player's identity and favorites are known yet. Until then the
 * app shows a loading screen, so nobody plays or stars games as the wrong
 * player (e.g. as a guest because the database was still waking up).
 */

type State = {
  /** Connected as a guest while the database was down: waiting for the server to settle it. */
  fallback: boolean;
  /** Reconnecting with the account found after a fallback. */
  switching: boolean;
  /** Ready once: the loading screen doesn't come back on later reloads. */
  booted: boolean;
  /** The player chose to go on without waiting. */
  dismissed: boolean;
};

let state: State = { fallback: false, switching: false, booted: false, dismissed: false };
let loading = true;
const listeners = new Set<() => void>();

function update(next: Partial<State> = {}) {
  state = { ...state, ...next };
  const ready = currentAccount() !== undefined && catalogPrefsNow() !== null && !state.fallback;
  if (ready) state = { ...state, booted: true, switching: false };
  loading = (!state.booted && !state.dismissed) || state.switching;
  for (const l of listeners) l();
}

subscribeAccount(() => update());
subscribeCatalogPrefs(() => update());
// The server sends `session:fallback` right after connecting, if it applies.
socket.on('connect', () => update({ fallback: false }));
socket.on('session:fallback', () => update({ fallback: true }));
socket.on('session:confirmed', () => update({ fallback: false }));
socket.on('session:stale', () => update({ fallback: false, switching: true }));

/** Goes on without waiting (e.g. offline, to play on this device). */
export const skipLoading = () => update({ dismissed: true, switching: false });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** `true` while the app should show its loading screen. */
export const isSessionLoading = () => loading;
export const useSessionLoading = () => useSyncExternalStore(subscribe, isSessionLoading);
