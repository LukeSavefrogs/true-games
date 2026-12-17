import { useLayoutEffect, useRef, useState } from 'react';
import { TURN_GAP_MS } from './timing';

/** True for `ms` (default TURN_GAP_MS) after `turn` changes: the new player waits before moving. */
export function useTurnGap(turn: unknown, ms = TURN_GAP_MS) {
  const [settling, setSettling] = useState(false);
  const seen = useRef(turn);
  // A layout effect: the hand must not look playable for a frame when the turn changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `ms` is read when the turn changes
  useLayoutEffect(() => {
    if (seen.current === turn) return;
    seen.current = turn;
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), ms);
    return () => {
      clearTimeout(timer);
      setSettling(false);
    };
  }, [turn]);
  return settling;
}
