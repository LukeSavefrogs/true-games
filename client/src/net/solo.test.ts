import { beforeEach, expect, it, vi } from 'vitest';

type Reply = { ok: true; saved: string[]; refused: string[] } | { ok: false; error: string } | 'offline' | 'auto';

const fake = vi.hoisted(() => {
  const handlers: Record<string, () => void> = {};
  return {
    handlers,
    connected: false,
    token: 'token-a',
    /** Server replies, in order; `offline` makes the emit time out, `auto` saves everything. */
    replies: [] as Reply[],
    sent: [] as { id: string }[][],
  };
});

vi.mock('./socket', () => ({
  connectOnce: () => {
    fake.connected = true;
    fake.handlers.connect?.();
  },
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
      emitWithAck: async (_event: string, payload: { results: { id: string }[] }) => {
        const reply = fake.replies.shift() ?? 'auto';
        if (reply === 'offline') throw new Error('timeout');
        fake.sent.push(payload.results);
        return reply === 'auto' ? { ok: true, saved: payload.results.map((r) => r.id), refused: [] } : reply;
      },
    }),
  },
}));
vi.mock('./storage', () => ({ getName: () => 'Anna', getToken: () => fake.token }));

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
});

const { reportSolo } = await import('./solo');
const game = { gameId: 'snake' as const, level: 'classic', won: false, score: 5, seconds: 30 };
const pending = () => JSON.parse(store.get('veroplay:solo-pending') ?? '[]') as { id: string }[];
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  vi.useRealTimers();
  store.clear();
  fake.sent.length = 0;
  fake.replies.length = 0;
  fake.connected = false;
  fake.token = 'token-a';
});

it('sends a game once connected, with an id', async () => {
  reportSolo(game);
  await settle();
  expect(fake.sent).toEqual([[{ ...game, id: expect.stringMatching(/^[0-9a-f]{24}$/) }]]);
  expect(pending()).toEqual([]);
});

it('keeps games while the server is unreachable, and retries', async () => {
  vi.useFakeTimers();
  fake.connected = true;
  fake.replies.push('offline');
  reportSolo(game);
  await vi.advanceTimersByTimeAsync(0);
  expect(pending()).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(fake.sent).toHaveLength(1);
  expect(pending()).toEqual([]);
});

it('drops games the server refuses, and the ones it keeps failing to save', async () => {
  fake.connected = true;
  fake.replies.push({ ok: true, saved: [], refused: ['x'] });
  reportSolo(game);
  await settle();
  // A reply that doesn't mention the game leaves it for later.
  const [{ id }] = pending();
  fake.replies.push({ ok: true, saved: [], refused: [id] });
  fake.handlers.connect?.();
  await settle();
  expect(pending()).toEqual([]);

  fake.replies.push({ ok: false, error: 'x' }, { ok: false, error: 'x' }, { ok: false, error: 'x' });
  reportSolo(game);
  await settle();
  fake.handlers.connect?.();
  await settle();
  fake.handlers.connect?.();
  await settle();
  expect(pending()).toEqual([]);
});

it('drops the games of another player', async () => {
  fake.connected = true;
  store.set('veroplay:solo-pending', JSON.stringify([{ ...game, id: 'abcdef123456', token: 'token-a' }]));
  fake.token = 'token-b';
  fake.handlers.connect?.();
  await settle();
  expect(fake.sent).toEqual([]);
  expect(pending()).toEqual([]);
});
