import { useEffect, useSyncExternalStore } from 'react';

/*
 * Whether a game on this page is over but still showing its last move: what
 * would give the result away, outside the game, waits for it.
 */

let holds = 0;
const listeners = new Set<() => void>();

function change(by: number) {
  holds += by;
  for (const l of listeners) l();
}

/** Holds the result until the returned function is called. */
export function holdResult() {
  change(1);
  return () => change(-1);
}

/** Holds it while `on`, for a game that waits for its last move without `useEndShown`. */
export const useHoldResult = (on: boolean) => useEffect(() => (on ? holdResult() : undefined), [on]);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useResultHeld = () => useSyncExternalStore(subscribe, () => holds > 0);
