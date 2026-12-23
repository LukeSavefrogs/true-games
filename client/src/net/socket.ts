import { t } from '@lingui/core/macro';
import type { Ack, ClientToServer, ServerToClient } from '@veroplay/shared';
import { io, type Socket } from 'socket.io-client';
import { getToken } from './storage';
import { getTab } from './tab';
import { isUnavailable } from './unavailable';

/** Who is connecting: this browser's token, this tab and whether the player is unavailable. */
export const socketAuth = () => ({ token: getToken(), tab: getTab(), unavailable: isUnavailable() });

export const socket: Socket<ServerToClient, ClientToServer> = io({
  auth: socketAuth(),
  autoConnect: false,
});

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
  const error = { ok: false as const, error: t`Server non raggiungibile` };
  if (!(await connected())) return error;
  try {
    return await send(socket.timeout(TIMEOUT));
  } catch {
    return error;
  }
}

/** With the room's `code`, on purpose: even if you are seated from another tab. */
export function leaveRoom(code?: string) {
  if (socket.connected) socket.emit('room:leave', code ? { code } : undefined);
}
