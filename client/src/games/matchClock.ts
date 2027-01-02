import { useEffect, useRef, useSyncExternalStore } from 'react';
import { gameCovered } from '../components/dialogOpen';
import { useResultHeld } from '../components/heldResult';
import { useGameOver, useIsTableHere } from '../net/localPlay';
import { useSaved } from './saveLocal';

/*
 * How long a game on the device has lasted, shown in its bar and on its end screen (online the server says it,
 * see RoomView). It stands still while the tab is hidden or the game is paused.
 * Single-player games count their own play time, for the records: they give it with `useOwnClock`.
 */

const TICK_MS = 200;
/** A longer gap between two ticks is time the page was asleep: it doesn't count. */
const MAX_GAP_MS = 1000;

export interface MatchClock {
  ms: number;
  over: boolean;
  /** The table has been on screen: when it goes away, the game is gone too. */
  seen: boolean;
}

/** The clock `gap` ms later. It starts again after an end screen (a rematch) or back from the setup. */
export function stepClock(
  clock: MatchClock,
  { table, over, paused }: { table: boolean; over: boolean; paused: boolean },
  gap: number,
): MatchClock {
  // Before the table loads, after a reload, the time saved is still good.
  if (!table) return clock.seen ? { ms: 0, over: false, seen: false } : clock;
  if (over) return { ms: clock.ms, over, seen: true };
  if (clock.over) return { ms: 0, over, seen: true };
  return { ms: paused ? clock.ms : clock.ms + Math.min(Math.max(gap, 0), MAX_GAP_MS), over, seen: true };
}

/** What is on screen, in whole seconds: null without a game. */
let shown: number | null = null;
const listeners = new Set<() => void>();
function show(seconds: number | null) {
  if (seconds === shown) return;
  shown = seconds;
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Seconds played in the game on the device, null if there is none. */
export const useLocalSeconds = () => useSyncExternalStore(subscribe, () => shown);

const owns = new Set<() => number>();
const pauses = new Set<() => boolean>();

/** Keeps the latest `read` in `set` while the component is on screen. */
function useIn<T>(set: Set<() => T>, read: () => T) {
  const latest = useRef(read);
  latest.current = read;
  useEffect(() => {
    const fn = () => latest.current();
    set.add(fn);
    return () => void set.delete(fn);
  }, [set]);
}

/** The game on screen counts its play time by itself: `seconds` reads it. */
export const useOwnClock = (seconds: () => number) => useIn(owns, seconds);

/**
 * Calls `tick` for every second played, for the games that count their own time: not while the tab is hidden, or a
 * window or a menu is over the game. With `running` false it stops.
 */
export function usePlaySeconds(tick: () => void, running = true) {
  const latest = useRef(tick);
  latest.current = tick;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (!document.hidden && !gameCovered()) latest.current();
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);
}

/** The clock stands still while `paused` is true, for games that can be paused. */
export const useClockPause = (paused: () => boolean) => useIn(pauses, paused);

/** Runs the clock of the game on this page. With `keep`, its time comes back after a reload, as the game does. */
export function LocalMatchClock({ keep = true }: { keep?: boolean }) {
  const [saved, setSaved] = useSaved('clock', 0);
  const clock = useRef<MatchClock>({ ms: keep ? saved : 0, over: false, seen: false });
  const table = useIsTableHere();
  const ended = useGameOver();
  // Over already while the last move is being shown.
  const held = useResultHeld();
  const now = useRef({ table, over: false });
  now.current = { table, over: ended || held };

  useEffect(() => {
    let last = performance.now();
    const tick = () => {
      const at = performance.now();
      const paused = document.hidden || [...pauses].some((p) => p());
      const next = stepClock(clock.current, { ...now.current, paused }, at - last);
      last = at;
      clock.current = next;
      const [own] = owns;
      if (own) show(Math.floor(own()));
      else {
        show(next.seen ? Math.floor(next.ms / 1000) : null);
        if (next.seen || next.ms === 0) setSaved(Math.floor(next.ms / 1000) * 1000);
      }
    };
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => {
      clearInterval(timer);
      show(null);
    };
  }, [setSaved]);
  return null;
}
