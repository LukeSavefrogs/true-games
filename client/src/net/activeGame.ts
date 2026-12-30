import { stillIn, type AwayGame, type GameId, type PlayerId, type RoomView } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { accountFailed, beforeSwitchingPlayer, currentAccount, subscribeAccount } from './account';
import { setPlaying } from './friends';
import { tError } from '../i18n';
import { connectOnce, leaveRoom, quitTournament, request, socket } from './socket';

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
  /** A marathon is under way: leaving would wipe it out, also between its games. */
  marathon?: boolean;
  /** The bracket of a tournament you are still in, between two matches. */
  tournament?: boolean;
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

/** Your game with no tab open on it (e.g. you closed it), as told by the server. */
let away: AwayGame | null = null;

export function setActiveGame(next: ActiveGame | null) {
  // Out of a tournament match, there is still its bracket to go back to.
  if (!next && away?.tournament && you) next = { code: away.code, gameId: away.gameId, me: you, tournament: true };
  if (JSON.stringify(state) === JSON.stringify(next)) return;
  state = next;
  if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
  else sessionStorage.removeItem(KEY);
  setPlaying(isPlaying(next));
  for (const l of listeners) l();
}

/** What to go back to in `room`, if anything; `seen` is whether you have seen its result, if the game is over. */
export function activeIn(room: RoomView, me: PlayerId, seen: boolean): ActiveGame | null {
  if (room.tournament && stillIn(room.tournament, me))
    return { code: room.code, gameId: room.gameId, me, tournament: true };
  if (!room.players.some((p) => p.id === me)) return null;
  const { code, status, match } = room;
  // Before a marathon's games there is only the draft.
  const active: ActiveGame = { code, gameId: room.marathon && status === 'lobby' ? null : room.gameId, me };
  if (room.marathon && room.marathon.picks.length > 0 && !room.marathon.outcome) active.marathon = true;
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

/** The player this tab is connected as; null while it changes. */
let you: PlayerId | null = null;
/** Connected as a guest because the database is down: `you` may not be the real player. */
let fallback = false;
socket.on('connect', () => {
  fallback = false;
  you = null;
});
socket.on('session:fallback', () => void (fallback = true));

/** Forgets the game of an account that signed out here, once someone else signs in: it isn't theirs. */
function dropOthers() {
  if (state && you && !fallback && currentAccount() && state.me !== you) setActiveGame(null);
}
subscribeAccount(dropOthers);

// You can lose your seat while elsewhere: away for too long, or in another room from another tab.
socket.on('room:seat', ({ id, code }) => {
  you = id;
  dropOthers();
  // Of another player: you signed out during a game, and may sign in again to go back to it.
  if (!state || id !== state.me) return;
  // Between two matches of a tournament there is no seat to lose.
  if (state.code === code || state.tournament) lost = null;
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

export const currentAwayGame = () => away;
export const useAwayGame = () => useSyncExternalStore(subscribe, () => away);

function setAway(next: AwayGame | null) {
  if (away === next) return;
  away = next;
  for (const l of listeners) l();
}
// On connecting the server says it again, if there is one.
let connecting = false;
socket.on('connect', () => {
  connecting = true;
  setAway(null);
});
socket.on('game:away', (game) => {
  setAway(game);
  // Remembered like a room you are in: there is no seat, but still a bracket to go back to.
  if (game?.tournament && (!state || state.tournament)) setActiveGame(null);
  else if (!game && state?.tournament && !fallback) {
    // Just updated, the server may not have the tournament yet: it says so once it does.
    const wait = connecting ? updatedAt + UPDATE_MS - Date.now() : 0;
    if (wait > 0) setTimeout(forgetBracket, wait);
    else forgetBracket();
  }
  connecting = false;
});

/** Out of the tournament, even if this tab missed the news. */
function forgetBracket() {
  if (!away && state?.tournament && !fallback) setActiveGame(null);
}

/** Leaves your room on purpose, even in the middle of a game. */
export function leaveGame(code: string) {
  // After a tournament match, the bracket is still there to go back to.
  if (state?.code === code) setActiveGame(null);
  leaveRoom(code);
}

/** Leaves a started tournament for good. Returns an error if the server didn't hear it: you are still in. */
export async function leaveTournament(code: string): Promise<string | null> {
  const res = await request((s) => s.emitWithAck('tournament:leave', { code }));
  if (!res.ok) return tError(res);
  if (away?.tournament) setAway(null);
  if (state?.code === code) setActiveGame(null);
  return null;
}

/** Drops what this tab holds in a room it isn't in anymore (e.g. as a spectator); your own room is kept. */
export function leaveIdleRoom() {
  if (!state || state.tournament) leaveRoom();
}

/** Whether you are a guest: signing in replaces you for good. */
const isGuest = () => currentAccount() === null && !accountFailed();
const underWay = () => isPlaying(state) || !!state?.marathon;

/**
 * Whether signing in now would lose your game, marathon or tournament: nobody
 * could take the guest's seat back. The server knows of your other tabs too.
 */
export async function signInEndsGame(): Promise<boolean> {
  if (!isGuest()) return false;
  const res = await request((s) => s.emitWithAck('room:stake'));
  return res.ok ? res.atStake : !!away || (underWay() && state?.me === you);
}

// Signing out keeps a game, to go back to it by signing in again; a waiting room isn't worth a taken seat.
beforeSwitchingPlayer(() => {
  if (state && ((isGuest() && state.me === you) || !underWay())) {
    // Sent right away: after the switch it would be someone else leaving.
    if (state.tournament) {
      quitTournament(state.code);
      setAway(null);
    }
    leaveGame(state.code);
  }
  you = null;
});
