import { currentGameId, type AwayGame, type GameId, type PlayerId, type RoomView } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { setPlaying } from './friends';
import { leaveRoom, socket } from './socket';

/*
 * The online game you are playing, kept while you look at other pages (e.g.
 * the leaderboard) so you can go back to it: only leaving it on purpose
 * interrupts it. Kept per tab, so reloading the page doesn't lose it.
 */

export interface ActiveGame {
  code: string;
  gameId: GameId;
  /** You, in that room. */
  me: PlayerId;
  /** The game ended while you were elsewhere: its result is waiting. */
  over?: boolean;
}

const KEY = 'veroplay:active-game';

function load(): ActiveGame | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ActiveGame | null;
    // Saved before an update that renamed the game.
    return saved && { ...saved, gameId: currentGameId(saved.gameId) };
  } catch {
    return null;
  }
}

let state = load();
const listeners = new Set<() => void>();
// Invites wait while you play, on every page.
setPlaying(!!state && !state.over);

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
  setPlaying(!!next && !next.over);
  for (const l of listeners) l();
}

// The room keeps sending updates while you are on other pages.
socket.on('room:update', (room: RoomView) => {
  if (!state || room.code !== state.code) return;
  // Interrupted (someone left) or you are no longer in it: nothing to go back to.
  // A tournament match still to be decided stays: it starts, or starts again, by itself.
  const waiting = !!room.match && !room.match.winner;
  if ((room.status === 'lobby' && !waiting) || !room.players.some((p) => p.id === state?.me)) setActiveGame(null);
  else setActiveGame({ ...state, over: room.status === 'finished' && !waiting });
});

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

/** Leaves your room when you go elsewhere, unless you are playing a game in it. */
export function leaveIdleRoom() {
  if (!state) leaveRoom();
}
