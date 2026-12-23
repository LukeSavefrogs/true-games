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

/**
 * iOS browsers that can add a site to the home screen: Safari, and Chrome,
 * Firefox and Edge from iOS 16.4. Not in-app browsers (WhatsApp, Instagram…),
 * where shared game links often open: they have no Safari token or name the app.
 */
function canAddToHomeScreen() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac: tell it apart by the touch screen.
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!ios || !/Safari\//.test(ua) || /FBAN|FBAV|Instagram|Line\/|Telegram|GSA\//i.test(ua)) return false;
  if (!/CriOS|FxiOS|EdgiOS/.test(ua)) return true;
  const [, major, minor] = ua.match(/OS (\d+)_(\d+)/) ?? [];
  return !major || Number(major) > 16 || (Number(major) === 16 && Number(minor) >= 4);
}

let dismissed = false;

function dismissedRecently() {
  if (dismissed) return true;
  try {
    return Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < DISMISS_MS;
  } catch {
    return false; // storage blocked
  }
}

let deferred: BeforeInstallPromptEvent | null = null;
let offer: InstallOffer = null;
const listeners = new Set<() => void>();

function update() {
  const next: InstallOffer =
    standalone() || dismissedRecently() ? null : deferred ? 'prompt' : canAddToHomeScreen() ? 'ios' : null;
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

/** Opens the browser's install dialog; true if the player accepted. */
export async function install() {
  if (!deferred) return false;
  const event = deferred;
  deferred = null; // a prompt can only be used once
  try {
    await event.prompt();
    return (await event.userChoice).outcome === 'accepted';
  } catch (e) {
    console.warn('Install prompt failed', e);
    return false;
  } finally {
    update();
  }
}

/** Hides the offer for a month. */
export function dismissInstall() {
  dismissed = true; // hides it even if storage is blocked
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // storage blocked: hidden for this session only
  }
  update();
}
