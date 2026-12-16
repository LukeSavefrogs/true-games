import { useEffect, useRef } from 'react';

/** Marks the history entries a page adds to catch "back". */
const GUARD = 'veroplay:back-guard';
const guarded = () => !!(history.state as Record<string, unknown> | null)?.[GUARD];
const pushGuard = () => history.pushState({ ...(history.state as object | null), [GUARD]: true }, '');

/**
 * While `on`, the browser's back button calls `onBack` instead of leaving
 * the page at `path`: an extra history entry for the same page takes the first "back".
 * Leaving on purpose meanwhile should navigate with `replace`, over that entry.
 */
export function useBackGuard(on: boolean, path: string, onBack: () => void) {
  const callback = useRef(onBack);
  callback.current = onBack;
  useEffect(() => {
    if (!on) return;
    if (!guarded()) pushGuard();
    const onPop = () => {
      // Forward onto the guard, or a jump of several entries away from the page.
      if (guarded() || location.pathname.toUpperCase() !== path.toUpperCase()) return;
      pushGuard();
      callback.current();
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [on, path]);
  // Once the game is over, the extra entry would only make "back" do nothing once.
  // Also on arrival: back from a page left mid-game, or a reload, lands on that entry.
  const was = useRef(true);
  useEffect(() => {
    if (was.current && !on && guarded()) history.back();
    was.current = on;
  }, [on]);
}
