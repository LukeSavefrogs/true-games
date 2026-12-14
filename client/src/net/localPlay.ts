import { useEffect } from 'react';
import { socket } from './socket';

/**
 * Tells the server when this tab plays a game on the device (against the
 * CPU, alone or with friends on the same screen), so friends see you "in
 * partita" like in an online room. Counters rather than flags, so the order
 * in which pages and end screens mount and unmount doesn't matter.
 */
let pages = 0;
let ended = 0;
let sent: boolean | null = null;

const playing = () => pages > 0 && ended === 0;

function send() {
  if (!socket.connected || sent === playing()) return;
  sent = playing();
  socket.emit('presence:local', { playing: sent });
}

// A new connection is a new socket on the server: it starts out not playing.
socket.on('connect', () => {
  sent = false;
  send();
});
socket.on('disconnect', () => void (sent = null));

/** Adds one to a counter; the returned function takes it back. */
function count(add: (n: number) => void): () => void {
  add(1);
  send();
  return () => {
    add(-1);
    send();
  };
}

/** On the page of a game played on the device, until the returned function is called. */
export const startPlaying = () => count((n) => void (pages += n));

/** An end screen is showing (the game is over), until the returned function is called. */
export const showGameOver = () => count((n) => void (ended += n));

/** On the page of a game played on the device. */
export const usePlayingHere = () => useEffect(startPlaying, []);

/** An end screen is showing: the game is over (until a rematch). */
export const useGameOverHere = () => useEffect(showGameOver, []);
