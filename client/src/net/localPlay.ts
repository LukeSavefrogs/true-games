import type { GameId, SoloGameId } from '@veroplay/shared';
import { useEffect, useSyncExternalStore } from 'react';
import { socket } from './socket';

type AnyGameId = GameId | SoloGameId;

/**
 * Tells the server when this tab plays a game on the device (against the
 * CPU, alone or with friends on the same screen) and which one, so friends see
 * you "in partita" like in an online room. Counters rather than flags, so the order
 * in which pages and end screens mount and unmount doesn't matter. A hidden
 * tab doesn't count, so one forgotten in the background doesn't either.
 */
let pages = 0;
let ended = 0;
/** The game on the page, null when none is chosen yet (e.g. between the games of a marathon). */
let game: AnyGameId | null = null;
/** Last thing told to the server (`gameId` only while playing), null when nothing was. */
let sent: { playing: boolean; gameId: AnyGameId | null } | null = null;
/** Tables of a game in progress on screen (a setup menu doesn't count). */
let tables = 0;
/** Tables of games that can be left without asking: they only matter to the clock. */
let others = 0;
const listeners = new Set<() => void>();

const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
const playing = () => pages > 0 && ended === 0 && visible();

function send() {
  const now = { playing: playing(), gameId: playing() ? game : null };
  if (!socket.connected || (sent?.playing === now.playing && sent.gameId === now.gameId)) return;
  sent = now;
  socket.emit('presence:local', now);
}

// A new connection is a new socket on the server: it starts out not playing.
socket.on('connect', () => {
  sent = { playing: false, gameId: null };
  send();
});
socket.on('disconnect', () => void (sent = null));
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', send);

/** Adds one to a counter; the returned function takes it back. */
function count(add: (n: number) => void): () => void {
  const changed = () => {
    send();
    for (const l of listeners) l();
  };
  add(1);
  changed();
  return () => {
    add(-1);
    changed();
  };
}

/** On the page of a game played on the device, until the returned function is called. */
export const startPlaying = () => count((n) => void (pages += n));

/** An end screen is showing (the game is over), until the returned function is called. */
export const showGameOver = () => count((n) => void (ended += n));

/** Sets the game on the page, for friends to see. */
export function setGameHere(gameId: AnyGameId | null) {
  game = gameId;
  send();
}

/** The game on the page is `gameId`. */
export const useGameHere = (gameId: AnyGameId | null) => useEffect(() => setGameHere(gameId), [gameId]);

/** On the page of a game played on the device. */
export function usePlayingHere(gameId: AnyGameId | null) {
  // Before starting, so that friends see the game at once.
  useGameHere(gameId);
  useEffect(startPlaying, []);
}

/** An end screen is showing: the game is over (until a rematch). */
export const useGameOverHere = () => useEffect(showGameOver, []);

/** A table is on screen, also once its game is over. */
export const useIsTableHere = () => useSyncExternalStore(subscribe, () => tables + others > 0);

/** A game is being played on this page: its table is on screen and it isn't over. */
export const isMidGame = () => tables > 0 && ended === 0;

/** The table of a game in progress is on screen (not its setup menu), until the returned function is called. */
export const showTable = () => count((n) => void (tables += n));

/** The table of a game in progress is on screen (while `on`): leaving the page would lose it. */
export const useTableHere = (on = true) => useEffect(() => (on ? showTable() : undefined), [on]);

/** The table of a game that can be left without asking is on screen (see `useTableHere` for the others). */
export const useFreeTableHere = () => useEffect(() => count((n) => void (others += n)), []);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Whether leaving the page now would throw away a game in progress. */
export const useMidGame = () => useSyncExternalStore(subscribe, isMidGame);

/** Whether an end screen is showing. */
export const isGameOver = () => ended > 0;
export const useGameOver = () => useSyncExternalStore(subscribe, isGameOver);
