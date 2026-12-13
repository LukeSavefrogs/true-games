import { useSyncExternalStore } from 'react';

/*
 * Offering to install the app. Chrome, Edge and Android browsers fire
 * `beforeinstallprompt`, which lets us open their install dialog from a
 * button; iOS has no such event, so there we explain the Share menu steps.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'veroplay:install-dismissed';
const DISMISS_MS = 30 * 24 * 60 * 60 * 1000;

export type InstallOffer = 'prompt' | 'ios' | null;

const standalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// iPadOS reports itself as a Mac: tell it apart by the touch screen.
const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const dismissedRecently = () => Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < DISMISS_MS;

let deferred: BeforeInstallPromptEvent | null = null;
let offer: InstallOffer = null;
const listeners = new Set<() => void>();

function update() {
  const next: InstallOffer = standalone() || dismissedRecently() ? null : deferred ? 'prompt' : isIos() ? 'ios' : null;
  if (next === offer) return;
  offer = next;
  for (const l of listeners) l();
}

// The event fires once, early: listen as soon as the module loads.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // we show our own banner instead of the browser's
  deferred = e as BeforeInstallPromptEvent;
  update();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  update();
});
update();

/** How the app can be installed here, or null (installed, unsupported or dismissed). */
export const useInstallOffer = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => offer,
  );

/** Opens the browser's install dialog. */
export async function install() {
  if (!deferred) return;
  const event = deferred;
  deferred = null; // a prompt can only be used once
  await event.prompt();
  update();
}

/** Hides the offer for a month. */
export function dismissInstall() {
  localStorage.setItem(DISMISS_KEY, String(Date.now()));
  update();
}
