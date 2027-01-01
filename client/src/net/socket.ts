import { t } from '@lingui/core/macro';
import type { Ack, ClientToServer, ServerToClient } from '@veroplay/shared';
import { io, type Socket } from 'socket.io-client';
import { getToken } from './storage';
import { getTab } from './tab';
import { isUnavailable } from './unavailable';

const isHidden = () => globalThis.document?.visibilityState === 'hidden';
/** When the tab went to the background, null while on screen. */
let hiddenSince = isHidden() ? Date.now() : null;

/**
 * Who is connecting: this browser's token, this tab, whether the player is
 * unavailable and for how long the tab has been in the background, read at
 * each connection (don't copy this object with a spread, which would fix it).
 */
export const socketAuth = () => ({
  token: getToken(),
  tab: getTab(),
  unavailable: isUnavailable(),
  get hiddenMs() {
    return hiddenSince === null ? null : Math.max(0, Date.now() - hiddenSince);
  },
});

export const socket: Socket<ServerToClient, ClientToServer> = io({
  auth: socketAuth(),
  autoConnect: false,
});

// Tells the server that the tab is closing, not just losing the connection.
globalThis.window?.addEventListener('pagehide', (e) => {
  if (!e.persisted) socket.disconnect();
});

/** Friends see you away, then offline, after a while in the background: the server counts the time. */
const sendHidden = () => {
  if (socket.connected) socket.emit('presence:hidden', { hidden: hiddenSince !== null });
};
globalThis.document?.addEventListener('visibilitychange', () => {
  hiddenSince = isHidden() ? (hiddenSince ?? Date.now()) : null;
  sendHidden();
});
// It may have changed while connecting.
socket.on('connect', sendHidden);

const TIMEOUT = 5000;

/**
 * Starts connecting unless the socket is already connected or connecting:
 * calling connect() again while the engine is open but the namespace isn't
 * yet sends another CONNECT packet, and the server drops the session.
 */
export function connectOnce() {
  if (!socket.active) socket.connect();
}

/**
 * Connects the socket; resolves false if it doesn't connect in time.
 * Resolves after every `connect` listener has run, so whatever they emit
 * (the `room:leave` in App) reaches the server before the caller's request.
 * Emitting while disconnected would instead buffer the request, which
 * Socket.IO flushes before firing `connect`.
 */
function connected(): Promise<boolean> {
  if (socket.connected) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      socket.off('connect', onConnect);
      resolve(ok);
    };
    const onConnect = () => done(true);
    const timer = setTimeout(() => done(false), TIMEOUT);
    socket.on('connect', onConnect);
    connectOnce();
  });
}

/** Request with a timeout: returns an error if the server doesn't respond. */
export async function request<T extends object>(send: (s: typeof socket) => Promise<Ack<T>>): Promise<Ack<T>> {
  const error = { ok: false as const, error: t`Server unreachable` };
  if (!(await connected())) return error;
  try {
    return await send(socket.timeout(TIMEOUT));
  } catch {
    return error;
  }
}

/** Leaves a started tournament without waiting for the answer. */
export function quitTournament(code: string) {
  if (socket.connected) socket.emit('tournament:leave', { code }, () => {});
}

/** With the room's `code`, on purpose: even if you are seated from another tab. */
export function leaveRoom(code?: string) {
  if (socket.connected) socket.emit('room:leave', code ? { code } : undefined);
}
