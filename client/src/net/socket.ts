import type { Ack, ClientToServer, ServerToClient } from '@veroplay/shared';
import { io, type Socket } from 'socket.io-client';
import { getToken } from './storage';

export const socket: Socket<ServerToClient, ClientToServer> = io({
  auth: { token: getToken() },
  autoConnect: false,
});

/** Richiesta con timeout: se il server non risponde restituisce un errore. */
export async function request<T extends object>(
  send: (s: typeof socket) => Promise<Ack<T>>,
): Promise<Ack<T>> {
  socket.connect();
  try {
    return await send(socket.timeout(5000));
  } catch {
    return { ok: false, error: 'Server non raggiungibile' };
  }
}

export function leaveRoom() {
  if (socket.connected) socket.emit('room:leave');
}
