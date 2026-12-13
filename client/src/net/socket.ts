import { t } from '@lingui/core/macro';
import { type Ack, type ClientToServer, type ServerToClient } from '@veroplay/shared';
import { io, type Socket } from 'socket.io-client';
import { getToken } from './storage';

export const socket: Socket<ServerToClient, ClientToServer> = io({
  // Read on every (re)connection: another tab may have logged in or out.
  auth: (cb) => cb({ token: getToken() }),
  autoConnect: false,
});

/** Request with a timeout: returns an error if the server doesn't respond. */
export async function request<T extends object>(
  send: (s: typeof socket) => Promise<Ack<T>>,
): Promise<Ack<T>> {
  socket.connect();
  try {
    return await send(socket.timeout(5000));
  } catch {
    return { ok: false, error: t`Server non raggiungibile` };
  }
}

export function leaveRoom() {
  if (socket.connected) socket.emit('room:leave');
}
