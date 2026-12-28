import { i18n } from '@lingui/core';
import type { Account } from '@veroplay/shared';
import { beforeEach, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ handlers: {} as Record<string, () => void> }));

vi.mock('../i18n', () => ({ getLang: () => 'it', setLang: vi.fn() }));
vi.mock('./socket', () => ({
  socket: { auth: { token: 'socket-token' }, on: (event: string, h: () => void) => (fake.handlers[event] = h) },
  socketAuth: () => ({}),
}));
vi.mock('./storage', () => ({
  getToken: () => 'test-token',
  saveName: vi.fn(),
  setToken: vi.fn(),
  TOKEN_KEY: 'token',
}));
vi.mock('./unavailable', () => ({ rememberUnavailable: vi.fn() }));

const anna = { username: 'anna' } as Account;
const answer = (account: Account | null) => ({ json: async () => ({ ok: true, account }) });
const fetchMock = vi.fn();
let net: typeof import('./account');

beforeEach(async () => {
  vi.resetModules();
  i18n.activate('it');
  fake.handlers = {};
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('document', { addEventListener: vi.fn() });
  net = await import('./account');
  // The page opens logged in, then the socket connects.
  fetchMock.mockResolvedValueOnce(answer(anna));
  await net.loadAccount();
  fake.handlers.connect();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('becomes a guest when the session is gone after a reconnection', async () => {
  fetchMock.mockResolvedValueOnce(answer(null));
  fake.handlers.connect();
  await vi.waitFor(() => expect(net.currentAccount()).toBeNull());
});

it('keeps the account if the server does not answer after a reconnection', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline'));
  fake.handlers.connect();
  await new Promise((resolve) => setTimeout(resolve));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(net.currentAccount()).toEqual(anna);
});

it('ignores an answer older than a change of the account', async () => {
  let reply = (_: object) => {};
  fetchMock.mockReturnValueOnce(new Promise((resolve) => (reply = resolve)));
  fake.handlers.connect();
  const bob = { username: 'bob' } as Account;
  fetchMock.mockResolvedValueOnce(answer(bob));
  await net.changeUsername('bob');
  reply(answer(null));
  await new Promise((resolve) => setTimeout(resolve));
  expect(net.currentAccount()).toEqual(bob);
});

it('checks again once the database is back', async () => {
  fetchMock.mockRejectedValueOnce(new Error('database down'));
  fake.handlers.connect();
  await new Promise((resolve) => setTimeout(resolve));
  expect(net.currentAccount()).toEqual(anna);
  fetchMock.mockResolvedValueOnce(answer(null));
  fake.handlers['session:confirmed']();
  await vi.waitFor(() => expect(net.currentAccount()).toBeNull());
});

it('asks about the player of the socket, even if another tab saved another token', async () => {
  fetchMock.mockResolvedValueOnce(answer(anna));
  fake.handlers.connect();
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(fetchMock.mock.calls[1][1].headers.authorization).toBe('Bearer socket-token');
});
