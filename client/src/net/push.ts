import { t } from '@lingui/core/macro';
import type { PushKind, PushSubscriptionJSON } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { tError } from '../i18n';
import { beforeSwitchingPlayer } from './account';
import { request, socket } from './socket';

/*
 * Push notifications of the account on this device (invites, friend
 * requests): the browser subscribes to its push service with the server's
 * key, and the server sends through it (server/src/push.ts). They need the
 * service worker of the built app, and on iPhone the app added to the home
 * screen. The service worker shows them (public/push-sw.js).
 */

export type PushStatus =
  /** Being checked. */
  | 'loading'
  /** This browser can't receive them (or the app isn't installed, on iPhone). */
  | 'unsupported'
  /** Turned off on the server. */
  | 'unavailable'
  /** The player blocked notifications for the site in the browser. */
  | 'denied'
  | 'off'
  | 'on';

let status: PushStatus = 'loading';
/** Kinds the account turned off (the same on every device). */
let kindsOff: readonly PushKind[] = [];
const listeners = new Set<() => void>();
const notifyListeners = () => {
  for (const l of listeners) l();
};
function set(next: PushStatus) {
  status = next;
  notifyListeners();
}
const subscribeStore = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const usePushStatus = () => useSyncExternalStore(subscribeStore, () => status);
export const usePushKindsOff = () => useSyncExternalStore(subscribeStore, () => kindsOff);

/** Turns a kind of notification on or off for the account; returns the error to show, if any. */
export async function setPushKind(kind: PushKind, on: boolean): Promise<string | null> {
  const res = await request((s) => s.emitWithAck('push:kind', { kind, on }));
  if (!res.ok) return tError(res);
  // The server's list: it includes changes made meanwhile on other devices.
  kindsOff = res.off;
  notifyListeners();
  return null;
}

/** iPhone and iPad: notifications only in the app added to the home screen. */
export const needsInstall = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function registration() {
  if (!supported()) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

/** The server's key as the browser wants it. */
function keyBytes(base64url: string) {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

const sameKey = (sub: PushSubscription, key: string) => {
  const own = sub.options.applicationServerKey;
  if (!own) return false;
  const a = new Uint8Array(own);
  const b = keyBytes(key);
  return a.length === b.length && a.every((x, i) => x === b[i]);
};

/** Subscribes to the browser's push service; some never answer (e.g. when it's unreachable): give up after a while. */
function subscribe(reg: ServiceWorkerRegistration, key: string) {
  return Promise.race([
    reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Push subscription timed out')), 20_000)),
  ]);
}

/** Drops a subscription made with old keys, here and on the server. */
async function forget(sub: PushSubscription) {
  await request((s) => s.emitWithAck('push:unsubscribe', { endpoint: sub.endpoint }));
  await sub.unsubscribe().catch(() => false);
}

const send = (sub: PushSubscription) =>
  request((s) => s.emitWithAck('push:subscribe', { subscription: sub.toJSON() as PushSubscriptionJSON }));

// The last check got no answer (e.g. the server is waking up): nothing is known
// yet, which is not "off". Checked again once the server answers.
let unanswered = false;
const retry = () => {
  if (unanswered) void refreshPush();
};
/** Also while connected (e.g. the database failed): a few more times, as no event follows. */
const RETRY_MS = 10_000;
const MAX_RETRIES = 5;
let retries = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
function answered(ok: boolean) {
  unanswered = !ok;
  clearTimeout(timer);
  if (ok) retries = 0;
  else if (socket.connected && retries < MAX_RETRIES) {
    retries++;
    timer = setTimeout(retry, RETRY_MS);
  }
}
// What is known is about the account that was signed in.
beforeSwitchingPlayer(() => {
  answered(true);
  kindsOff = [];
  set('loading');
});
socket.on('connect', retry);
socket.on('session:confirmed', retry);
globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') retry();
});

/** Checks whether this device gets the account's notifications. */
export async function refreshPush() {
  try {
    await refresh();
  } catch (e) {
    console.error('Checking notifications failed', e);
    set('off');
  }
}

async function refresh() {
  const reg = await registration();
  if (!reg) return set('unsupported');
  let sub = await reg.pushManager.getSubscription();
  const res = await request((s) => s.emitWithAck('push:status', { endpoint: sub?.endpoint ?? null }));
  answered(res.ok);
  if (!res.ok) return;
  kindsOff = res.off;
  if (!res.publicKey) return set('unavailable');
  if (Notification.permission === 'denied') return set('denied');
  if (!sub || !res.subscribed) return set('off');
  // The server changed its keys: subscribe again with the new one.
  if (!sameKey(sub, res.publicKey)) {
    await forget(sub);
    sub = await subscribe(reg, res.publicKey);
    if (!(await send(sub)).ok) return set('off');
  }
  set('on');
}

/** Turns notifications on (asking the browser's permission); returns the error to show, if any. */
export async function enablePush(): Promise<string | null> {
  try {
    return await enable();
  } catch (e) {
    // E.g. the push service can't be reached, or a private window (Chrome has no push there).
    console.error('Turning on notifications failed', e);
    set('off');
    return t`Couldn't turn on notifications in this browser`;
  }
}

async function enable(): Promise<string | null> {
  const reg = await registration();
  if (!reg) {
    set('unsupported');
    return null;
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    set(permission === 'denied' ? 'denied' : 'off');
    return null;
  }
  const res = await request((s) => s.emitWithAck('push:status', { endpoint: null }));
  if (!res.ok) return tError(res);
  if (!res.publicKey) {
    set('unavailable');
    return null;
  }
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, res.publicKey)) {
    await forget(sub);
    sub = null;
  }
  sub ??= await subscribe(reg, res.publicKey);
  const saved = await send(sub);
  if (!saved.ok) return tError(saved);
  set('on');
  return null;
}

/** Turns notifications off on this device; returns the error to show, if any. */
export async function disablePush(): Promise<string | null> {
  const sub = await (await registration())?.pushManager.getSubscription();
  if (sub) {
    const res = await request((s) => s.emitWithAck('push:unsubscribe', { endpoint: sub.endpoint }));
    if (!res.ok) return tError(res);
    await sub.unsubscribe().catch(() => {});
  }
  set('off');
  return null;
}

/** A tap on a notification while the app is open: the service worker asks to show a page. */
export function onPushOpen(open: (path: string) => void) {
  if (!supported()) return () => {};
  const handle = (e: MessageEvent) => {
    const data = e.data as { type?: unknown; url?: unknown } | null;
    if (data?.type === 'push:open' && typeof data.url === 'string' && data.url.startsWith('/')) open(data.url);
  };
  navigator.serviceWorker.addEventListener('message', handle);
  return () => navigator.serviceWorker.removeEventListener('message', handle);
}
