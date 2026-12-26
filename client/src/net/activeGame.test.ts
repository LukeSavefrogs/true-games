import type { RoomView } from '@veroplay/shared';
import { beforeEach, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  handlers: {} as Record<string, (p: unknown) => void>,
  left: [] as (string | undefined)[],
  switchPlayer: () => {},
  account: null as object | null,
  playing: false,
  connects: 0,
  stored: {} as Record<string, string>,
}));

vi.mock('./socket', () => ({
  socket: { on: (event: string, handler: (p: unknown) => void) => (fake.handlers[event] = handler) },
  leaveRoom: (code?: string) => fake.left.push(code),
  connectOnce: () => fake.connects++,
}));
vi.mock('./account', () => ({
  beforeSwitchingPlayer: (listener: () => void) => (fake.switchPlayer = listener),
  currentAccount: () => fake.account,
  accountFailed: () => false,
}));
vi.mock('./friends', () => ({ setPlaying: (playing: boolean) => (fake.playing = playing) }));
vi.stubGlobal('sessionStorage', {
  getItem: (key: string) => fake.stored[key] ?? null,
  setItem: (key: string, value: string) => (fake.stored[key] = value),
  removeItem: (key: string) => delete fake.stored[key],
});

vi.stubGlobal('location', { pathname: '/leaderboard' });

const load = () => import('./activeGame');
let game: Awaited<ReturnType<typeof load>>;

const room = (view: Partial<RoomView>) =>
  ({ code: 'ABCD', gameId: 'tictactoe', status: 'lobby', players: [{ id: 'me' }], ...view }) as RoomView;
const update = (view: Partial<RoomView>) => fake.handlers['room:update'](room(view));
const seat = (code: string | null, id = 'me') => fake.handlers['room:seat']({ id, code });
const waiting = { code: 'ABCD', gameId: 'tictactoe', me: 'me', waiting: true } as const;

beforeEach(async () => {
  vi.resetModules();
  Object.assign(fake, { left: [], account: null, playing: false, connects: 0, stored: {} });
  game = await load();
});

it('keeps a room whose game has not started while you are on other pages', () => {
  game.setActiveGame(waiting);
  game.leaveIdleRoom();
  expect(fake.left).toEqual([]);
  // A friend comes in: still waiting, and still yours.
  update({ players: [{ id: 'me' }, { id: 'friend' }] as RoomView['players'] });
  expect(game.currentActiveGame()).toEqual(waiting);
  game.leaveGame('ABCD');
  expect(fake.left).toEqual(['ABCD']);
  expect(game.currentActiveGame()).toBeNull();
});

it('leaves what is not your room', () => {
  game.leaveIdleRoom();
  expect(fake.left).toEqual([undefined]);
});

it('holds the invites only while a game is on', () => {
  game.setActiveGame(waiting);
  expect(fake.playing).toBe(false);
  update({ status: 'playing' });
  expect(fake.playing).toBe(true);
  update({ status: 'finished' });
  expect(fake.playing).toBe(false);
  expect(game.currentActiveGame()?.over).toBe(true);
});

it('goes back to waiting when the game is interrupted, and ends once you are out of the room', () => {
  game.setActiveGame({ code: 'ABCD', gameId: 'tictactoe', me: 'me' });
  update({ status: 'lobby' });
  expect(game.currentActiveGame()).toEqual(waiting);
  update({ players: [] });
  expect(game.currentActiveGame()).toBeNull();
});

it('does not announce again a result already seen', () => {
  expect(game.activeIn(room({ status: 'finished' }), 'me', true)).toEqual(waiting);
  game.setActiveGame(waiting);
  update({ status: 'finished' });
  expect(game.currentActiveGame()).toEqual(waiting);
});

it('keeps a tournament match only until it is decided', () => {
  const match = { winner: null } as RoomView['match'];
  expect(game.activeIn(room({ match }), 'me', true)).toEqual({ code: 'ABCD', gameId: 'tictactoe', me: 'me' });
  const decided = { winner: 'me' } as RoomView['match'];
  expect(game.activeIn(room({ match: decided, status: 'finished' }), 'me', true)).toBeNull();
});

it('connects again after a reload, to keep the seat', async () => {
  expect(fake.connects).toBe(0);
  game.setActiveGame(waiting);
  vi.resetModules();
  game = await load();
  expect(game.currentActiveGame()).toEqual(waiting);
  expect(fake.connects).toBe(1);
});

it('forgets the room once the seat is lost', () => {
  game.setActiveGame(waiting);
  seat('ABCD');
  expect(game.currentActiveGame()).toEqual(waiting);
  seat(null);
  expect(game.currentActiveGame()).toBeNull();
  // In another room, from another tab.
  game.setActiveGame(waiting);
  seat('WXYZ');
  expect(game.currentActiveGame()).toBeNull();
});

it('remembers the room while the server is being updated, and on its own page', () => {
  game.setActiveGame(waiting);
  fake.handlers['server:restarting'](undefined);
  seat(null);
  expect(game.currentActiveGame()).toEqual(waiting);
  vi.useFakeTimers({ now: Date.now() + 3 * 60_000 });
  location.pathname = '/room/abcd';
  seat(null);
  expect(game.currentActiveGame()).toEqual(waiting);
  // The page joined it again: still yours once you leave it.
  seat('ABCD');
  game.forgetLostSeat('ABCD');
  expect(game.currentActiveGame()).toEqual(waiting);
  seat(null);
  location.pathname = '/leaderboard';
  game.forgetLostSeat('ABCD');
  expect(game.currentActiveGame()).toBeNull();
  vi.useRealTimers();
});

const playing = { code: 'ABCD', gameId: 'tictactoe', me: 'me' } as const;

it.each([null, {}])('signing in or out leaves a waiting room (account: %o)', (account) => {
  fake.account = account;
  game.setActiveGame(waiting);
  fake.switchPlayer();
  expect(fake.left).toEqual(['ABCD']);
  expect(game.currentActiveGame()).toBeNull();
});

it('signing in as a guest gives up the game: nobody could go back to it', () => {
  seat('ABCD');
  game.setActiveGame(playing);
  fake.switchPlayer();
  expect(fake.left).toEqual(['ABCD']);
  expect(game.currentActiveGame()).toBeNull();
  expect(fake.playing).toBe(false);
});

it('signing out and in again goes back to the game', () => {
  seat('ABCD');
  game.setActiveGame(playing);
  fake.account = {};
  fake.switchPlayer();
  seat(null, 'guest');
  fake.account = null;
  fake.switchPlayer();
  seat('ABCD');
  expect(fake.left).toEqual([]);
  expect(game.currentActiveGame()).toEqual(playing);
});

it('says when signing in would lose a game', () => {
  seat('ABCD');
  expect(game.signInEndsGame()).toBe(false);
  game.setActiveGame(waiting);
  expect(game.signInEndsGame()).toBe(false);
  game.setActiveGame(playing);
  expect(game.signInEndsGame()).toBe(true);
  // Signed out during a game: signing in goes back to it.
  seat(null, 'guest');
  expect(game.signInEndsGame()).toBe(false);
});

it('a guest with a game open in no tab loses that one too', () => {
  fake.handlers['game:away']({ code: 'WXYZ', gameId: 'chess' });
  expect(game.signInEndsGame()).toBe(true);
  fake.switchPlayer();
  expect(fake.left).toEqual(['WXYZ']);
});
