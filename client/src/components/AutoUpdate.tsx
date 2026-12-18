import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

import { applyUpdate, isBusy, useUpdateReady } from '../pwa';

/** True if the player has typed something in a field of the page, which a reload would lose. */
const hasTypedText = () =>
  [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].some(
    (f) => !['checkbox', 'radio', 'hidden'].includes(f.type) && f.value !== '',
  );

/** How long after opening the page a new version still installs at once. */
const STARTUP_MS = 10_000;
const openedAt = performance.now();
let touched = false;
for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
  window.addEventListener(type, () => (touched = true), { capture: true, once: true, passive: true });
}

/**
 * True right after the page opens, before the player does anything. A reload
 * doesn't install a waiting version (the old one keeps serving the page), so
 * one found now is installed at once: the extra reload goes unnoticed.
 */
const justOpened = () => !touched && performance.now() - openedAt < STARTUP_MS;

/**
 * Installs a new version of the app by itself, outside games, at a moment the
 * reload goes unnoticed: on the next page change, or while the app is in the
 * background (unless something is typed in a field). Never while the player is
 * using a page. A version found as the page opens is installed at once.
 */
export function AutoUpdate() {
  const ready = useUpdateReady();
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    const moved = previous.current !== pathname;
    previous.current = pathname;
    if (ready && (moved || justOpened()) && !isBusy(pathname)) applyUpdate();
  }, [ready, pathname]);

  useEffect(() => {
    if (!ready) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden' && !isBusy(location.pathname) && !hasTypedText()) applyUpdate();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [ready]);

  return null;
}
