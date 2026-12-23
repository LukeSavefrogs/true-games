import { useSyncExternalStore } from 'react';

/*
 * "Non disponibile": friends don't see what you are doing and can't invite you.
 * The server decides (see `setUnavailable` in friends.ts); this tab remembers it
 * to tell the server again after a reload or a lost connection, and forgets it
 * when it closes.
 */

const KEY = 'veroplay:unavailable';

function read() {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    // No storage: it lasts until the page reloads.
    return false;
  }
}

let unavailable = read();
const listeners = new Set<() => void>();

export const isUnavailable = () => unavailable;

export function rememberUnavailable(on: boolean) {
  unavailable = on;
  try {
    if (on) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch {}
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useUnavailable = () => useSyncExternalStore(subscribe, isUnavailable);
