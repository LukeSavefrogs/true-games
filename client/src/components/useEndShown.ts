import { useCallback, useEffect, useRef, useState } from 'react';
import { holdResult } from './heldResult';

/**
 * When to show the end screen: once the game is over and its table has finished
 * showing the last move (`onBusy(false)`), plus `delayMs`. A table that never
 * calls `onBusy` only waits for `delayMs`.
 */
export function useEndShown(over: boolean, delayMs = 0) {
  const [busy, setBusy] = useState(false);
  // The effects of the table run before the one below: it reads here a move
  // that has just started, before `busy` is rendered.
  const busyNow = useRef(false);
  const onBusy = useCallback((on: boolean) => {
    busyNow.current = on;
    setBusy(on);
  }, []);
  const [shown, setShown] = useState(over);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `busy` runs it again when the move has been shown
  useEffect(() => {
    if (!over) {
      setShown(false);
      return;
    }
    if (busyNow.current) return;
    if (delayMs <= 0) {
      setShown(true);
      return;
    }
    const timer = setTimeout(() => setShown(true), delayMs);
    return () => clearTimeout(timer);
  }, [over, busy, delayMs]);
  // News that would give the result away (e.g. a mission completed) waits too.
  const held = over && !shown;
  useEffect(() => (held ? holdResult() : undefined), [held]);
  return { shown: over && shown, busy, onBusy };
}

/** For a table: tells `onBusy` whether the last move is still being shown. */
export function useReportBusy(busy: boolean, onBusy?: (busy: boolean) => void) {
  useEffect(() => {
    onBusy?.(busy);
    // Leaving halfway (e.g. for the next game): nothing is being shown any more.
    return () => onBusy?.(false);
  }, [busy, onBusy]);
}

/**
 * `value` as it was before `held`, for as long as it lasts: e.g. a score that
 * must not give the result away while the last move is being shown.
 */
export function useHeld<T>(value: T, held: boolean): T {
  const [kept, setKept] = useState(() => value);
  if (!held && kept !== value) setKept(() => value);
  return held ? kept : value;
}
