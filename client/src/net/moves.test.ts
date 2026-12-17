import { afterEach, beforeEach, expect, it, vi } from 'vitest';

type Reply = { resolve: (r: { ok: true }) => void; reject: (e: Error) => void };

const fake = vi.hoisted(() => ({
  connected: true,
  sent: [] as unknown[],
  replies: [] as Reply[],
  closed: 0,
  /** The ping has expired: Socket.IO buffers instead of sending. */
  expired: false,
  sendBuffer: [] as unknown[],
}));

vi.mock('./socket', () => ({
  socket: {
    get connected() {
      return fake.connected;
    },
    timeout: (ms: number) => ({
      emitWithAck: (_event: string, move: unknown) =>
        new Promise((resolve, reject) => {
          if (fake.expired) fake.sendBuffer.push(move);
          else fake.sent.push(move);
          fake.replies.push({ resolve, reject });
          setTimeout(() => reject(new Error('operation has timed out')), ms);
        }),
    }),
    get sendBuffer() {
      return fake.sendBuffer;
    },
    io: { engine: { close: () => fake.closed++ } },
  },
}));

const { moveSender, STALL_MS, MOVE_TIMEOUT_MS } = await import('./moves');

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(fake, { connected: true, sent: [], replies: [], closed: 0, expired: false, sendBuffer: [] });
});
afterEach(() => vi.useRealTimers());

it('sends moves at once while the server answers', async () => {
  const stalls: boolean[] = [];
  const replies: unknown[] = [];
  const moves = moveSender(
    (on) => stalls.push(on),
    (r) => replies.push(r),
  );
  void moves.send({ roll: true });
  void moves.send({ keep: [0] });
  expect(fake.sent).toEqual([{ roll: true }, { keep: [0] }]);
  for (const r of fake.replies) r.resolve({ ok: true });
  await vi.advanceTimersByTimeAsync(0);
  expect(replies).toHaveLength(2);
  expect(stalls).toEqual([]);
});

it('drops moves made while offline', () => {
  fake.connected = false;
  void moveSender(
    () => {},
    () => {},
  ).send({ roll: true });
  expect(fake.sent).toEqual([]);
});

it('drops moves made while an earlier one gets no reply', async () => {
  const stalls: boolean[] = [];
  const moves = moveSender(
    (on) => stalls.push(on),
    () => {},
  );
  void moves.send({ roll: true });
  await vi.advanceTimersByTimeAsync(STALL_MS);
  expect(stalls).toEqual([true]);
  void moves.send({ roll: true });
  void moves.send({ roll: true });
  expect(fake.sent).toHaveLength(1);

  // A late reply lets the board play again.
  fake.replies[0].resolve({ ok: true });
  await vi.advanceTimersByTimeAsync(0);
  expect(stalls).toEqual([true, false]);
  void moves.send({ keep: [1] });
  expect(fake.sent).toHaveLength(2);
});

it('drops the connection when a move gets no reply at all', async () => {
  const moves = moveSender(
    () => {},
    () => {},
  );
  void moves.send({ roll: true });
  await vi.advanceTimersByTimeAsync(MOVE_TIMEOUT_MS);
  expect(fake.closed).toBe(1);
});

it('takes back a move Socket.IO would buffer and send after reconnecting', async () => {
  const stalls: boolean[] = [];
  fake.expired = true;
  void moveSender(
    (on) => stalls.push(on),
    () => {},
  ).send({ roll: true });
  expect(fake.sendBuffer).toEqual([]);
  await vi.advanceTimersByTimeAsync(MOVE_TIMEOUT_MS);
  expect(stalls).toEqual([]);
  expect(fake.closed).toBe(0);
});
