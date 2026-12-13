import type { GameId, PlayerId, RoomView } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { setPlaying } from './friends';
import { leaveRoom, socket } from './socket';
import { getName } from './storage';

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
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as ActiveGame | null;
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
  if (room.status === 'lobby' || !room.players.some((p) => p.id === state?.me)) setActiveGame(null);
  else setActiveGame({ ...state, over: room.status === 'finished' });
});

/*
 * A new connection (e.g. after reloading the page) isn't in any room: the tab
 * playing the game takes its seat back, so it keeps getting the updates.
 * Other tabs don't, and can't take over the game.
 */
socket.on('connect', () => {
  const active = state;
  if (!active) return;
  socket
    .timeout(5000)
    .emitWithAck('room:join', { code: active.code, name: getName() })
    .then((res) => {
      // The game is gone, or you are no longer in it.
      if (!res.ok && state?.code === active.code) setActiveGame(null);
    })
    .catch(() => {});
});
if (state) socket.connect();

/** Leaves your room on purpose, even in the middle of a game. */
export function leaveGame() {
  setActiveGame(null);
  leaveRoom();
}

/** Leaves your room when you go elsewhere, unless you are playing a game in it. */
export function leaveIdleRoom() {
  if (!state) leaveRoom();
}
