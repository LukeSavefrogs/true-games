import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { i18n } from '@lingui/core';
import { Server } from 'socket.io';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({ url: '' }));

// The client connects to its own origin: point it at the test server.
vi.mock('socket.io-client', async (original) => {
  const real = await original<typeof import('socket.io-client')>();
  return { ...real, io: (opts: object) => real.io(server.url, { ...opts, transports: ['websocket'] }) };
});
vi.mock('./storage', () => ({ getToken: () => 'test-token' }));

let io: Server;
const received: string[] = [];

beforeAll(async () => {
  i18n.activate('it');
  const http = createServer();
  io = new Server(http);
  io.on('connection', (s) => {
    s.on('room:leave', () => received.push('room:leave'));
    s.on('room:create', (_p, ack) => {
      received.push('room:create');
      ack({ ok: true, code: 'ABCD' });
    });
  });
  await new Promise<void>((resolve) => http.listen(0, resolve));
  server.url = `http://localhost:${(http.address() as AddressInfo).port}`;
});

afterAll(async () => {
  const { socket } = await import('./socket');
  socket.disconnect();
  await io.close();
});

it('sends what connect listeners emit before a request made while disconnected', async () => {
  const { request, socket } = await import('./socket');
  // Like useLeaveOutsideRooms in App, outside a room's page.
  socket.on('connect', () => socket.emit('room:leave'));
  const res = await request((s) => s.emitWithAck('room:create', { gameId: 'rps', name: 'Ada' }));
  expect(res).toEqual({ ok: true, code: 'ABCD' });
  expect(received).toEqual(['room:leave', 'room:create']);
});
