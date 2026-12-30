import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
vi.stubGlobal('document', page);

const handlers = vi.hoisted(() => ({}) as Record<string, (p: unknown) => void>);
vi.mock('./socket', () => ({
  connectOnce: () => {},
  request: async () => ({ ok: false, error: '' }),
  socket: { auth: {}, on: (event: string, handler: (p: unknown) => void) => (handlers[event] = handler) },
}));
vi.mock('./account', () => ({ currentAccount: () => null, subscribeAccount: () => {} }));
let shown: () => { invites: { code: string }[] };
vi.mock('react', () => ({
  useSyncExternalStore: (_subscribe: unknown, get: typeof shown) => {
    shown = get;
    return get();
  },
}));

const { useFriends } = await import('./friends');
const codes = () => {
  useFriends();
  return shown().invites.map((i) => i.code);
};
const show = (state: string) => {
  page.visibilityState = state;
  page.dispatchEvent(new Event('visibilitychange'));
};
const MINUTE = 60_000;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('drops an invite after two minutes without an answer', () => {
  handlers['friends:invited']({ code: 'AAAA' });
  vi.advanceTimersByTime(2 * MINUTE - 1);
  expect(codes()).toEqual(['AAAA']);
  vi.advanceTimersByTime(1);
  expect(codes()).toEqual([]);
});

it('keeps an invite received in the background until the player is back', () => {
  show('hidden');
  handlers['friends:invited']({ code: 'BBBB' });
  vi.advanceTimersByTime(10 * MINUTE);
  expect(codes()).toEqual(['BBBB']);
  show('visible');
  vi.advanceTimersByTime(2 * MINUTE - 1);
  expect(codes()).toEqual(['BBBB']);
  vi.advanceTimersByTime(1);
  expect(codes()).toEqual([]);
});
