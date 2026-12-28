import { expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  handlers: {} as Record<string, () => void>,
  connected: true,
  sent: [] as boolean[],
  games: [] as (string | null)[],
}));

vi.mock('./socket', () => ({
  socket: {
    get connected() {
      return fake.connected;
    },
    on: (event: string, handler: () => void) => (fake.handlers[event] = handler),
    emit: (_event: string, p: { playing: boolean; gameId: string | null }) => {
      fake.sent.push(p.playing);
      fake.games.push(p.gameId);
    },
  },
}));

const { isMidGame, setGameHere, showGameOver, showTable, startPlaying } = await import('./localPlay');

it('reports a game on the device until its end screen or leaving the page', () => {
  const leave = startPlaying();
  expect(fake.sent).toEqual([true]);
  const rematch = showGameOver();
  expect(fake.sent).toEqual([true, false]);
  // Rematch: the end screen goes away.
  rematch();
  expect(fake.sent).toEqual([true, false, true]);
  leave();
  expect(fake.sent).toEqual([true, false, true, false]);
});

it('reports it again on a new connection, and nothing while offline', () => {
  fake.sent.length = 0;
  fake.connected = false;
  fake.handlers.disconnect();
  const leave = startPlaying();
  expect(fake.sent).toEqual([]);
  fake.connected = true;
  fake.handlers.connect();
  expect(fake.sent).toEqual([true]);
  leave();
  expect(fake.sent).toEqual([true, false]);
});

it('tells which game it is, and when it changes', () => {
  fake.sent.length = fake.games.length = 0;
  setGameHere('chess');
  expect(fake.sent).toEqual([]);
  const leave = startPlaying();
  setGameHere('chess');
  setGameHere('scopa');
  setGameHere(null);
  leave();
  setGameHere('snake');
  expect(fake.games).toEqual(['chess', 'scopa', null, null]);
  expect(fake.sent).toEqual([true, true, true, false]);
  setGameHere(null);
});

it('is mid-game while a table is on screen and its game is not over', () => {
  expect(isMidGame()).toBe(false);
  const hide = showTable();
  expect(isMidGame()).toBe(true);
  const rematch = showGameOver();
  expect(isMidGame()).toBe(false);
  rematch();
  expect(isMidGame()).toBe(true);
  hide();
  expect(isMidGame()).toBe(false);
});
