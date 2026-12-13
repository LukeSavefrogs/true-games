import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

/*
 * The installed app keeps an offline copy of itself: a new version is
 * downloaded in the background but only shows after a reload. When one is
 * ready, AutoUpdate reloads at a quiet moment, never during a game.
 */

const HOUR = 60 * 60 * 1000;

/** Pages where a reload would interrupt a game: rooms, the TV screen and local games. */
export const isBusy = (path: string) => /^\/(room|watch)\//.test(path) || /^\/game\/[^/]+\/[^/]+/.test(path);

let ready = false;
// The new version already controls this tab (another tab installed it): only a reload is left.
let activated = false;
const listeners = new Set<() => void>();
const markReady = () => {
  ready = true;
  for (const l of listeners) l();
};

const updateSW = registerSW({
  onNeedRefresh: markReady,
  // Installing the new version reaches every open tab: a tab in the middle of a
  // game keeps playing and reloads later, when AutoUpdate finds a quiet moment.
  onNeedReload() {
    if (!isBusy(location.pathname)) return location.reload();
    activated = true;
    markReady();
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => void registration.update().catch(() => {});
    // An installed app can stay open for days: look for updates every hour
    // and whenever it comes back to the foreground.
    setInterval(check, HOUR);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
  },
});

/** True when a new version is downloaded and waiting for a reload. */
export const useUpdateReady = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => ready,
  );

/** Installs the waiting version and reloads the page. */
export const applyUpdate = () => (activated ? location.reload() : void updateSW(true));
