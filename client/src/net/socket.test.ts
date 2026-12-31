import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { i18n } from '@lingui/core';
import { Server } from 'socket.io';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
vi.stubGlobal('document', page);

const server = vi.hoisted(() => ({ url: '' }));

// The client connects to its own origin: point it at the test server.
vi.mock('socket.io-client', async (original) => {
  const real = await original<typeof import('socket.io-client')>();
  return { ...real, io: (opts: object) => real.io(server.url, { ...opts, transports: ['websocket'] }) };
});
vi.mock('./storage', () => ({ getToken: () => 'test-token' }));

let io: Server;
const received: string[] = [];
let connections = 0;
const hidden: boolean[] = [];
let hiddenMs: unknown;

beforeAll(async () => {
  i18n.activate('it');
  const http = createServer();
  io = new Server(http);
  io.on('connection', (s) => {
    connections++;
    hiddenMs = s.handshake.auth.hiddenMs;
    s.on('presence:hidden', (p) => hidden.push(p.hidden));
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

it('answers requests started while the socket is connecting', async () => {
  const { request, socket } = await import('./socket');
  socket.disconnect();
  // The engine is open but the namespace hasn't connected yet: a request
  // started now must not send a second CONNECT packet.
  const open = new Promise<void>((resolve) => socket.io.once('open', () => resolve()));
  socket.connect();
  await open;
  connections = 0;
  const send = () => request((s) => s.emitWithAck('room:create', { gameId: 'rps', name: 'Ada' }));
  // Like the Leaderboard on load, which asks for two things at once.
  const [a, b] = await Promise.all([send(), send()]);
  expect(a).toEqual({ ok: true, code: 'ABCD' });
  expect(b).toEqual({ ok: true, code: 'ABCD' });
  // Each extra CONNECT opened another server-side socket (or, over polling, killed the session).
  expect(connections).toBe(1);
});

it('tells when the tab goes to the background, and for how long when it connects from there', async () => {
  const { socket } = await import('./socket');
  const show = (state: string) => {
    page.visibilityState = state;
    page.dispatchEvent(new Event('visibilitychange'));
  };
  expect(hiddenMs).toBe(null);
  hidden.length = 0;
  show('hidden');
  await expect.poll(() => hidden).toEqual([true]);

  socket.disconnect();
  await new Promise((r) => setTimeout(r, 50));
  socket.connect();
  await expect.poll(() => hidden).toEqual([true, true]);
  expect(hiddenMs).toBeGreaterThanOrEqual(45);

  show('visible');
  await expect.poll(() => hidden).toEqual([true, true, false]);
  socket.disconnect().connect();
  await expect.poll(() => hidden).toEqual([true, true, false, false]);
  expect(hiddenMs).toBe(null);
});
