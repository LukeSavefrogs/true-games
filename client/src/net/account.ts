import { t } from '@lingui/core/macro';
import { type Account, type Lang, type MsgParams } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { getLang, setLang } from '../i18n';
import { socket } from './socket';
import { getToken, saveName, setToken, TOKEN_KEY } from './storage';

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

async function api<T>(path: string, body?: object): Promise<({ ok: true } & T) | { ok: false; error: string; params?: MsgParams }> {
  try {
    const res = await fetch(`/api/auth/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${getToken()}`, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return await res.json();
  } catch {
    return { ok: false, error: t`Server non raggiungibile` };
  }
}

/** Reconnects the socket with the current token, so the server sees the new identity. */
function reconnect() {
  if (socket.active) socket.disconnect().connect();
}

export async function loadAccount() {
  const res = await api<{ account: Account | null }>('me');
  set({ status: 'ready', account: res.ok ? res.account : null });
}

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
  reconnect();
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

/** Wears an unlocked title or frame (null for none). */
export async function changeReward(kind: 'title' | 'frame', id: string | null): Promise<Result> {
  const res = await api<{ account: Account }>(kind, { [kind]: id });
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
  await api('logout', {});
  setToken();
  reconnect();
  set({ status: 'ready', account: null });
}

/**
 * Logged in or out in another tab: follows it, so this tab's socket and HTTP
 * requests don't end up with different identities.
 */
export function followOtherTabs() {
  window.addEventListener('storage', (e) => {
    if (e.key !== TOKEN_KEY) return;
    reconnect();
    void loadAccount();
  });
}
