import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

import { applyUpdate, useUpdateReady } from '../pwa';

/** Pages where a reload would interrupt a game: the update waits until the player leaves. */
const isBusy = (path: string) => /^\/(room|watch)\//.test(path) || /^\/game\/[^/]+\/[^/]+/.test(path);

/**
 * Installs a new version of the app by itself, outside games, at a moment the
 * reload goes unnoticed: on the next page change, or while the app is in the
 * background. Never on the spot, so nothing being typed is lost.
 */
export function AutoUpdate() {
  const ready = useUpdateReady();
  const { pathname } = useLocation();
  // The page shown when the update became ready: reload only once the player moves on.
  const readyOn = useRef<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (readyOn.current === null) readyOn.current = pathname;
    else if (pathname !== readyOn.current && !isBusy(pathname)) applyUpdate();
  }, [ready, pathname]);

  useEffect(() => {
    if (!ready) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden' && !isBusy(location.pathname)) applyUpdate();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [ready]);

  return null;
}
