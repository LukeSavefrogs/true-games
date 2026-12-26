import type { AwayGame, GameId, PlayerId, RoomView } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { accountFailed, beforeSwitchingPlayer, currentAccount } from './account';
import { setPlaying } from './friends';
import { connectOnce, leaveRoom, socket } from './socket';

/*
 * The online room you are in, kept while you look at other pages (e.g. the
 * leaderboard) so you can go back to it and friends can join it: only leaving
 * on purpose, or entering another one, takes you out. Kept per tab, so
 * reloading the page doesn't lose it.
 */

export interface ActiveGame {
  code: string;
  /** null while a marathon has no game yet. */
  gameId: GameId | null;
  /** You, in that room. */
  me: PlayerId;
  /** The game ended while you were elsewhere: its result is waiting. */
  over?: boolean;
  /** No game is on: it is still to start, or you have already seen its result. */
  waiting?: boolean;
}

const KEY = 'veroplay:active-game';

function load(): ActiveGame | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ActiveGame | null;
  } catch {
    return null;
  }
}

const isPlaying = (a: ActiveGame | null) => !!a && !a.over && !a.waiting;

let state = load();
const listeners = new Set<() => void>();
// Invites wait while you play, on every page.
setPlaying(isPlaying(state));
// After a reload, on any page: the seat is held only for a while without a connection.
if (state) connectOnce();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const currentActiveGame = () => state;
export const useActiveGame = () => useSyncExternalStore(subscribe, () => state);

export function setActiveGame(next: ActiveGame | null) {
  if (JSON.stringify(state) === JSON.stringify(next)) return;
  state = next;
  if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
  else sessionStorage.removeItem(KEY);
  setPlaying(isPlaying(next));
  for (const l of listeners) l();
}

/** What to go back to in `room`, if anything; `seen` is whether you have seen its result, if the game is over. */
export function activeIn(room: RoomView, me: PlayerId, seen: boolean): ActiveGame | null {
  if (!room.players.some((p) => p.id === me)) return null;
  const { code, status, match } = room;
  // Before a marathon's games there is only the draft.
  const active: ActiveGame = { code, gameId: room.marathon && status === 'lobby' ? null : room.gameId, me };
  // A tournament match still to be decided starts, or starts again, by itself.
  if (status === 'playing' || (match && !match.winner)) return active;
  if (status === 'finished' && !seen) return { ...active, over: true };
  // Once decided, a match has nothing more to wait for.
  return match ? null : { ...active, waiting: true };
}

// The room keeps sending updates while you are on other pages.
socket.on('room:update', (room: RoomView) => {
  if (state && room.code === state.code) setActiveGame(activeIn(room, state.me, !!state.waiting));
});

/** While the server is being updated, the new one may not have the room yet. */
const UPDATE_MS = 2 * 60_000;
let updatedAt = -UPDATE_MS;
socket.on('server:restarting', () => void (updatedAt = Date.now()));

/** The room of the page you are on, if you lost your seat in it: the page may still join it again. */
let lost: string | null = null;

/** The player this tab is connected as. */
let you: PlayerId | null = null;

// You can lose your seat while elsewhere: away for too long, or in another room from another tab.
socket.on('room:seat', ({ id, code }) => {
  you = id;
  // Of another player: you signed out during a game, and may sign in again to go back to it.
  if (!state || id !== state.me) return;
  if (state.code === code) lost = null;
  else if (Date.now() - updatedAt < UPDATE_MS) return;
  else if (location.pathname.toUpperCase() === `/ROOM/${state.code}`) lost = state.code;
  else setActiveGame(null);
});

/** Leaving the page of room `code`: forgets it if the seat was lost meanwhile. */
export function forgetLostSeat(code: string) {
  if (lost !== code) return;
  lost = null;
  if (state?.code === code) setActiveGame(null);
}

/** Your game with no tab open on it (e.g. you closed it), as told by the server. */
let away: AwayGame | null = null;
export const currentAwayGame = () => away;
export const useAwayGame = () => useSyncExternalStore(subscribe, () => away);

function setAway(next: AwayGame | null) {
  if (away === next) return;
  away = next;
  for (const l of listeners) l();
}
// On connecting the server says it again, if there is one.
socket.on('connect', () => setAway(null));
socket.on('game:away', setAway);

/** Leaves your room on purpose, even in the middle of a game. */
export function leaveGame(code: string) {
  setActiveGame(null);
  leaveRoom(code);
}

/** Drops what this tab holds in a room it isn't in anymore (e.g. as a spectator); your own room is kept. */
export function leaveIdleRoom() {
  if (!state) leaveRoom();
}

/** Whether you are a guest still connected as such: signing in replaces you for good. */
const isGuest = () => currentAccount() === null && !accountFailed();

/** Signing in now would lose your game in progress: nobody could take the guest's seat back. */
export const signInEndsGame = () => isGuest() && (!!away || (isPlaying(state) && state?.me === you));

// Signing out keeps a game, to go back to it by signing in again; a waiting room isn't worth a taken seat.
beforeSwitchingPlayer(() => {
  const code = state && (signInEndsGame() || !isPlaying(state)) ? state.code : null;
  if (isGuest() && away && away.code !== code) leaveRoom(away.code);
  if (code) leaveGame(code);
});
