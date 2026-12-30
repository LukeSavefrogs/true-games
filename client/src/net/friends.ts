import type { Ack, FriendsView, GameInvite } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { tError } from '../i18n';
import { currentAccount, subscribeAccount } from './account';
import { connectOnce, request, socket } from './socket';
import { rememberUnavailable } from './unavailable';

/*
 * Friends of the logged-in account, kept up to date in real time: while
 * logged in the socket stays connected, so friends see you online and
 * invites arrive on any page. Guests have no friends.
 */

interface State {
  /** null for guests, or until loaded. */
  view: FriendsView | null;
  /** Invites received and not answered yet, newest last. */
  invites: GameInvite[];
  /** Friends who turned down your invite, to tell you. */
  declined: string[];
  /** You are playing a game: accepting an invite would leave it. */
  playing: boolean;
}

let state: State = { view: null, invites: [], declined: [], playing: false };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useFriends = () => useSyncExternalStore(subscribe, () => state);

/** An invite is dropped after this long on screen without an answer. */
const INVITE_MS = 2 * 60_000;

export async function loadFriends() {
  if (!currentAccount()) return set({ view: null });
  const res = await request((s) => s.emitWithAck('friends:list'));
  if (res.ok) set({ view: res.view });
}

/** Sends a request and reloads the list; returns the error to show, if any. */
async function act(send: Parameters<typeof request<object>>[0]): Promise<string | null> {
  const res: Ack = await request(send);
  if (!res.ok) return tError(res);
  await loadFriends();
  return null;
}

export const searchUsers = (query: string) => request((s) => s.emitWithAck('friends:search', { query }));
export const askFriend = (userId: string) => act((s) => s.emitWithAck('friends:request', { userId }));
export const answerFriend = (userId: string, accept: boolean) =>
  act((s) => s.emitWithAck('friends:respond', { userId, accept }));
export const removeFriend = (userId: string) => act((s) => s.emitWithAck('friends:remove', { userId }));

/** Invites a friend into the room you are in. */
export async function inviteFriend(userId: string, team = false): Promise<string | null> {
  const res: Ack = await request((s) => s.emitWithAck('friends:invite', { userId, team }));
  return res.ok ? null : tError(res);
}

function keepUnavailable(unavailable: boolean) {
  rememberUnavailable(unavailable);
  // Sent again when the connection comes back.
  Object.assign(socket.auth, { unavailable });
}

/** Turns "Unavailable" on or off; returns the error to show, if any. */
export async function setUnavailable(unavailable: boolean): Promise<string | null> {
  const res: Ack = await request((s) => s.emitWithAck('presence:unavailable', { unavailable }));
  if (!res.ok) return tError(res);
  keepUnavailable(unavailable);
  return null;
}

const dropInvite = (invite: GameInvite) => set({ invites: state.invites.filter((i) => i !== invite) });

/** Answers an invite: if accepted, the caller opens the room. */
export function answerInvite(invite: GameInvite, accept: boolean) {
  dropInvite(invite);
  if (!accept) socket.emit('friends:decline', { code: invite.code });
}

/** Runs `act` now, or as soon as the tab comes back on screen: friends who are away still find their invites. */
function whenVisible(act: () => void) {
  if (document.visibilityState !== 'hidden') return act();
  const onChange = () => {
    if (document.visibilityState === 'hidden') return;
    document.removeEventListener('visibilitychange', onChange);
    act();
  };
  document.addEventListener('visibilitychange', onChange);
}

export const dismissDeclined = () => set({ declined: [] });

/** Set while you have a game in progress, to hold the invites. */
export function setPlaying(playing: boolean) {
  if (state.playing !== playing) set({ playing });
}

socket.on('connect', () => void loadFriends());
socket.on('presence:unavailable', ({ unavailable }) => keepUnavailable(unavailable));
socket.on('friends:changed', () => void loadFriends());
socket.on('friends:presence', ({ id, status, gameId }) => {
  if (!state.view) return;
  const friends = state.view.friends.map((f) => (f.id === id ? { ...f, status, gameId } : f));
  set({ view: { ...state.view, friends } });
});
socket.on('friends:invited', (invite) => {
  // A new invite to the same room replaces the old one.
  const invites = state.invites.filter((i) => i.code !== invite.code);
  set({ invites: [...invites, invite] });
  whenVisible(() =>
    setTimeout(() => {
      if (state.invites.includes(invite)) dropInvite(invite);
    }, INVITE_MS),
  );
});
socket.on('friends:declined', ({ name }) => set({ declined: [...state.declined, name] }));

// Logged in: stay connected, to be seen online and receive invites.
let wasAccount: string | null | undefined;
subscribeAccount(() => {
  const account = currentAccount();
  const id = account ? account.username : account;
  if (id === wasAccount) return;
  wasAccount = id;
  if (account) {
    connectOnce();
    void loadFriends();
  } else {
    set({ view: null, invites: [], declined: [], playing: false });
  }
});
