import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * A game can offer the details of its last result (e.g. Scopa's points of the
 * last deal): the end screen then shows a "Dettagli" button that calls it.
 */
let current: (() => void) | null = null;
const listeners = new Set<() => void>();

function set(open: (() => void) | null) {
  current = open;
  listeners.forEach((l) => l());
}

/** Offers `open` to the end screen while it is set. */
export function useEndDetails(open: (() => void) | null) {
  const latest = useRef(open);
  latest.current = open;
  const offered = open !== null;
  useEffect(() => {
    if (!offered) return;
    const fn = () => latest.current?.();
    set(fn);
    return () => {
      if (current === fn) set(null);
    };
  }, [offered]);
}

/** The details offered by the game on screen, if any. */
export function useEndDetailsAction() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
