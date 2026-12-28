import { t } from '@lingui/core/macro';
import type { Account, Lang, MsgParams } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { getLang, setLang } from '../i18n';
import { socket, socketAuth } from './socket';
import { getToken, saveName, setToken, TOKEN_KEY } from './storage';
import { rememberUnavailable } from './unavailable';

/*
 * Optional account of this browser. Guests play as before; logging in swaps
 * the browser token for the account's, and the socket reconnects with it.
 */

type State = { status: 'loading' } | { status: 'ready'; account: Account | null };

let state: State = { status: 'loading' };
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  // The account's language follows it to every device.
  if (next.status === 'ready' && next.account?.lang) void setLang(next.account.lang);
  for (const l of listeners) l();
}

export function subscribeAccount(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Current account outside React: `undefined` while loading, `null` for guests. */
export const currentAccount = () => (state.status === 'loading' ? undefined : state.account);

/** Current account: `undefined` while loading, `null` for guests. */
export function useAccount(): Account | null | undefined {
  const s = useSyncExternalStore(subscribeAccount, () => state);
  return s.status === 'loading' ? undefined : s.account;
}

type Result = { ok: true } | { ok: false; error: string; params?: MsgParams };

async function api<T>(
  path: string,
  body?: object,
  token = getToken(),
): Promise<({ ok: true } & T) | { ok: false; error: string; params?: MsgParams }> {
  try {
    const res = await fetch(`/api/auth/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return await res.json();
  } catch {
    return { ok: false, error: t`Server unreachable` };
  }
}

/** Reconnects the socket with the current token, so the server sees the new identity. */
function reconnect() {
  socket.auth = socketAuth();
  // Also while still connecting: it may have sent the old token already.
  if (socket.active) socket.disconnect().connect();
}

const switching = new Set<() => void>();
/** Calls `listener` before signing in or out, while still connected as the player you were. */
export function beforeSwitchingPlayer(listener: () => void) {
  switching.add(listener);
  return () => void switching.delete(listener);
}

/** Reconnects as another player, who starts out available. */
function switchPlayer() {
  for (const l of switching) l();
  rememberUnavailable(false);
  reconnect();
}

// The guest logged in from another tab (e.g. with the link of a password reset): this one follows.
globalThis.window?.addEventListener('storage', (e) => {
  if (e.key !== TOKEN_KEY || !e.oldValue || !e.newValue || currentAccount() !== null) return;
  switchPlayer();
  void loadAccount();
});

// Connected as a guest while the database was down: the server found the account again.
socket.on('session:stale', reconnect);

// Levelled up: the server equipped the frame just unlocked.
socket.on('rewards:equipped', (rewards) => {
  if (state.status === 'ready' && state.account) set({ status: 'ready', account: { ...state.account, ...rewards } });
});

// The password was reset elsewhere: this connection's session is gone.
socket.on('session:revoked', () => {
  // Another tab of this browser may have already saved the new session
  // (the reset happened here): only drop the token this socket was using.
  const revoked = (socket.auth as { token?: string }).token;
  if (getToken() === revoked) setToken();
  rememberUnavailable(false);
  socket.auth = socketAuth();
  // The server closes the old connection: open a new one with the current token.
  socket.disconnect().connect();
  void loadAccount();
});

// The last load of the account failed (server or database unreachable):
// shown as a guest meanwhile, and loaded again once the server answers.
let failed = false;
export const accountFailed = () => failed;

export async function loadAccount() {
  const res = await api<{ account: Account | null }>('me');
  failed = !res.ok;
  set({ status: 'ready', account: res.ok ? res.account : null });
}

const retryAccount = () => {
  if (failed) void loadAccount();
};

/**
 * Asks again who is connected: after a reconnection the session may be gone
 * (e.g. another database), and the server would treat the account as a guest.
 * With the socket's token: another tab may have saved a different one.
 */
async function recheckAccount() {
  const before = state;
  const { token } = socket.auth as { token?: string };
  const res = await api<{ account: Account | null }>('me', undefined, token);
  // No answer: keep the account. State changed meanwhile (e.g. a login): the answer is old.
  if (!res.ok || state !== before) return;
  if (before.status === 'ready' && JSON.stringify(before.account) === JSON.stringify(res.account)) return;
  set({ status: 'ready', account: res.account });
}

const refreshAccount = () => {
  if (failed) void loadAccount();
  else if (state.status === 'ready') void recheckAccount();
};

let connectedBefore = false;
socket.on('connect', () => {
  if (connectedBefore) refreshAccount();
  else retryAccount();
  connectedBefore = true;
});
// The database is back and this is a guest: the check on `connect` may have failed.
socket.on('session:confirmed', refreshAccount);
socket.on('session:stale', retryAccount);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') retryAccount();
});

export async function register(username: string, email: string, password: string): Promise<Result> {
  const res = await api<{ account: Account }>('register', { username, email, password, lang: getLang() });
  if (!res.ok) return res;
  saveName(res.account.username);
  set({ status: 'ready', account: res.account });
  return { ok: true };
}

export async function login(loginName: string, password: string): Promise<Result> {
  const res = await api<{ token: string; account: Account }>('login', { login: loginName, password });
  if (!res.ok) return res;
  setToken(res.token);
  saveName(res.account.username);
  switchPlayer();
  set({ status: 'ready', account: res.account });
  return { ok: true };
}

// One request per token: opening the page twice (or React's dev double effects)
// must not use the link up and then report it as invalid.
const verifying = new Map<string, Promise<Result>>();

/** Confirms the email with the emailed token; refreshes the account if it's this one. */
export function verifyEmail(token: string): Promise<Result> {
  let pending = verifying.get(token);
  if (!pending) {
    pending = api('verify', { token }).then(async (res) => {
      if (res.ok && state.status === 'ready' && state.account) await loadAccount();
      return res;
    });
    verifying.set(token, pending);
  }
  return pending;
}

/** Sends the confirmation email again. */
export async function resendConfirmation(): Promise<Result> {
  return api('verify/resend', {});
}

/** Asks for an email with a link to reset the password (always ok, unless rate limited). */
export async function forgotPassword(loginName: string): Promise<Result> {
  return api('forgot', { login: loginName });
}

/** Whether a reset link is still valid (null if the server can't be reached). */
export async function checkResetToken(token: string): Promise<boolean | null> {
  const res = await api<{ valid: boolean }>('reset/check', { token });
  return res.ok ? res.valid : null;
}

/** Sets a new password with the emailed token and logs this browser in. */
export async function resetPassword(token: string, password: string): Promise<Result> {
  const res = await api<{ token: string; account: Account }>('reset', { token, password });
  if (!res.ok) return res;
  setToken(res.token);
  saveName(res.account.username);
  switchPlayer();
  set({ status: 'ready', account: res.account });
  return { ok: true };
}

export async function changeUsername(username: string): Promise<Result> {
  const res = await api<{ account: Account }>('username', { username });
  if (!res.ok) return res;
  saveName(res.account.username);
  set({ status: 'ready', account: res.account });
  return { ok: true };
}

/** Equips an unlocked avatar (null for the initial). */
export async function changeAvatar(avatar: string | null): Promise<Result> {
  const res = await api<{ account: Account }>('avatar', { avatar });
  if (!res.ok) return res;
  set({ status: 'ready', account: res.account });
  return { ok: true };
}

/** Wears an unlocked frame (null for none). */
export async function changeFrame(frame: string | null): Promise<Result> {
  const res = await api<{ account: Account }>('frame', { frame });
  if (!res.ok) return res;
  set({ status: 'ready', account: res.account });
  return { ok: true };
}

/**
 * Changes the language of the site: on this browser right away and, when
 * logged in, also on the account.
 */
export async function setLanguage(lang: Lang): Promise<Result> {
  await setLang(lang);
  if (state.status !== 'ready' || !state.account) return { ok: true };
  const res = await api<{ account: Account }>('lang', { lang });
  if (!res.ok) return res;
  set({ status: 'ready', account: res.account });
  return { ok: true };
}

export async function logout() {
  // Another tab changed the player: if it is a guest, you are already out, and they may be in a game.
  if (getToken() !== (socket.auth as { token?: string }).token) {
    switchPlayer();
    await loadAccount();
    if (!failed && !currentAccount()) return;
  }
  await api('logout', {});
  setToken();
  switchPlayer();
  set({ status: 'ready', account: null });
}
