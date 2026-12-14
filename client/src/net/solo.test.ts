import { beforeEach, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const handlers: Record<string, () => void> = {};
  return {
    handlers,
    connected: false,
    /** Server replies, in order; `offline` makes the emit time out. */
    replies: [] as ({ ok: boolean } | 'offline')[],
    sent: [] as unknown[],
  };
});

vi.mock('./socket', () => ({
  socket: {
    get connected() {
      return fake.connected;
    },
    connect: () => {
      fake.connected = true;
      fake.handlers.connect?.();
    },
    on: (event: string, handler: () => void) => (fake.handlers[event] = handler),
    timeout: () => ({
      emitWithAck: async (_event: string, payload: { result: unknown }) => {
        const reply = fake.replies.shift() ?? { ok: true };
        if (reply === 'offline') throw new Error('timeout');
        fake.sent.push(payload.result);
        return reply;
      },
    }),
  },
}));
vi.mock('./storage', () => ({ getName: () => 'Anna' }));

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
});

const { reportSolo } = await import('./solo');
const game = { gameId: 'snake' as const, level: 'classic', won: false, score: 5, seconds: 30 };
const pending = () => JSON.parse(store.get('veroplay:solo-pending') ?? '[]') as unknown[];
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  store.clear();
  fake.sent.length = 0;
  fake.replies.length = 0;
  fake.connected = false;
});

it('sends a game once connected, with an id', async () => {
  reportSolo(game);
  await settle();
  expect(fake.sent).toEqual([{ ...game, id: expect.stringMatching(/^[0-9a-f]{24}$/) }]);
  expect(pending()).toEqual([]);
});

it('keeps games while the server is unreachable', async () => {
  fake.connected = true;
  fake.replies.push('offline');
  reportSolo(game);
  await settle();
  expect(pending()).toHaveLength(1);
  fake.handlers.connect?.();
  await settle();
  expect(fake.sent).toHaveLength(1);
  expect(pending()).toEqual([]);
});

it('drops a game the server keeps refusing', async () => {
  fake.connected = true;
  fake.replies.push({ ok: false }, { ok: false }, { ok: false });
  reportSolo(game);
  await settle();
  expect(pending()).toHaveLength(1);
  fake.handlers.connect?.();
  await settle();
  fake.handlers.connect?.();
  await settle();
  expect(pending()).toEqual([]);
});
