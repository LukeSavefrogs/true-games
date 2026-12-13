import { useEffect, useRef, useState } from 'react';

const DEFAULT_TURN_GAP_MS = 2000;

/**
 * Pause when the turn passes to another player: the last cards land, then
 * there is time to see what happened before the next move. Set at build
 * time with VITE_TURN_GAP_MS (milliseconds).
 */
export const TURN_GAP_MS = parseGap(import.meta.env.VITE_TURN_GAP_MS);

/** Milliseconds from the variable, or the default if missing or invalid. */
export function parseGap(value: string | undefined): number {
  const n = Number(value);
  return value?.trim() && Number.isFinite(n) && n >= 0 ? n : DEFAULT_TURN_GAP_MS;
}

/** The computer moves once the pause is over and the cards have landed. */
export const CPU_DELAY_MS = TURN_GAP_MS + 300;

/** True for TURN_GAP_MS after `turn` changes: the new player waits before moving. */
export function useTurnGap(turn: unknown) {
  const [settling, setSettling] = useState(false);
  const seen = useRef(turn);
  useEffect(() => {
    if (seen.current === turn) return;
    seen.current = turn;
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), TURN_GAP_MS);
    return () => {
      clearTimeout(timer);
      setSettling(false);
    };
  }, [turn]);
  return settling;
}
