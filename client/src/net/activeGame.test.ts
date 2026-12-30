import type { RoomView } from '@veroplay/shared';
import { beforeEach, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  handlers: {} as Record<string, (p: unknown) => void>,
  left: [] as (string | undefined)[],
  switchPlayer: () => {},
  account: null as object | null,
  accountChanged: () => {},
  stake: null as boolean | null,
  playing: false,
  connects: 0,
  stored: {} as Record<string, string>,
}));

vi.mock('./socket', () => ({
  socket: {
    on: (event: string, handler: (p: unknown) => void) => {
      const before = fake.handlers[event];
      fake.handlers[event] = (p) => {
        before?.(p);
        handler(p);
      };
    },
  },
  leaveRoom: (code?: string) => fake.left.push(code),
  quitTournament: (code: string) => fake.left.push(`tournament ${code}`),
  connectOnce: () => fake.connects++,
  request: async () => (fake.stake === null ? { ok: false, error: '' } : { ok: true, atStake: fake.stake }),
}));
vi.mock('../i18n', () => ({ tError: (res: { error: string }) => res.error }));
vi.mock('./account', () => ({
  beforeSwitchingPlayer: (listener: () => void) => (fake.switchPlayer = listener),
  currentAccount: () => fake.account,
  accountFailed: () => false,
  subscribeAccount: (listener: () => void) => (fake.accountChanged = listener),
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
  Object.assign(fake, { handlers: {}, left: [], account: null, stake: null, playing: false, connects: 0, stored: {} });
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
  fake.account = null;
  seat(null, 'guest');
  fake.switchPlayer();
  seat('ABCD');
  expect(fake.left).toEqual([]);
  expect(game.currentActiveGame()).toEqual(playing);
});

it('asks the server if signing in would lose a game', async () => {
  fake.stake = true;
  expect(await game.signInEndsGame()).toBe(true);
  fake.stake = false;
  expect(await game.signInEndsGame()).toBe(false);
  // An account doesn't lose its seat.
  fake.stake = true;
  fake.account = {};
  expect(await game.signInEndsGame()).toBe(false);
});

it('judges by itself if signing in would lose a game, when the server is unreachable', async () => {
  seat('ABCD');
  game.setActiveGame(waiting);
  expect(await game.signInEndsGame()).toBe(false);
  game.setActiveGame({ ...waiting, marathon: true });
  expect(await game.signInEndsGame()).toBe(true);
  game.setActiveGame(playing);
  expect(await game.signInEndsGame()).toBe(true);
  // Signed out during a game: signing in goes back to it.
  seat(null, 'guest');
  expect(await game.signInEndsGame()).toBe(false);
  // Open in no tab.
  fake.handlers['game:away']({ code: 'WXYZ', gameId: 'chess' });
  expect(await game.signInEndsGame()).toBe(true);
});

it('signing out keeps a marathon between its games', () => {
  seat('ABCD');
  fake.account = {};
  const marathon = { ...waiting, marathon: true };
  game.setActiveGame(marathon);
  fake.switchPlayer();
  expect(fake.left).toEqual([]);
  expect(game.currentActiveGame()).toEqual(marathon);
});

it("forgets an account's game once another account signs in", () => {
  seat('ABCD');
  game.setActiveGame(playing);
  fake.account = {};
  fake.switchPlayer();
  fake.account = null;
  fake.handlers.connect(undefined);
  seat(null, 'guest');
  expect(game.currentActiveGame()).toEqual(playing);
  // Signing up keeps the guest's id, and doesn't connect again.
  fake.account = {};
  fake.accountChanged();
  expect(game.currentActiveGame()).toBeNull();

  game.setActiveGame(playing);
  fake.handlers.connect(undefined);
  fake.accountChanged();
  expect(game.currentActiveGame()).toEqual(playing);
  seat(null, 'other');
  expect(game.currentActiveGame()).toBeNull();
});

it('keeps the game while connected as a guest because the database is down', () => {
  fake.account = {};
  game.setActiveGame(playing);
  fake.handlers.connect(undefined);
  fake.handlers['session:fallback'](undefined);
  seat(null, 'fallback');
  expect(game.currentActiveGame()).toEqual(playing);
});

it('keeps the bracket of a tournament you are still in, also without a seat', () => {
  const tournament = {
    size: 6,
    entrants: [{ id: 'me' }, { id: 'b' }],
    bracket: [[{ a: 'me', b: 'b', winner: null }]],
    outcome: null,
    quit: [] as string[],
  } as unknown as NonNullable<RoomView['tournament']>;
  game.setActiveGame(waiting);
  update({ status: 'playing', players: [], tournament });
  seat(null);
  expect(game.currentActiveGame()).toMatchObject({ code: 'ABCD', tournament: true });
  expect(fake.playing).toBe(true);
  update({ status: 'playing', players: [], tournament: { ...tournament, quit: ['me'] } });
  expect(game.currentActiveGame()).toBeNull();
});

const bracket = { code: 'HUBB', gameId: 'tictactoe', tournament: true };

it('goes back to the bracket after a won match, until the server says you are out', () => {
  seat('ABCD');
  game.setActiveGame(playing);
  update({ status: 'finished', match: { winner: 'me' } as RoomView['match'] });
  fake.handlers['game:away'](bracket);
  // First its result, then the bracket.
  expect(game.currentActiveGame()).toMatchObject({ code: 'ABCD', over: true });
  game.setActiveGame(null);
  expect(game.currentActiveGame()).toEqual({ ...bracket, me: 'me' });
  expect(fake.playing).toBe(true);
  // Leaving the page of the match keeps the bracket.
  game.leaveGame('ABCD');
  expect(game.currentActiveGame()).toMatchObject({ code: 'HUBB' });
  // Out while this tab wasn't connected.
  fake.handlers.connect(undefined);
  seat(null);
  fake.handlers['game:away'](null);
  expect(game.currentActiveGame()).toBeNull();
  expect(fake.playing).toBe(false);
});

it('leaves a tournament only once the server knows', async () => {
  seat(null);
  fake.handlers['game:away'](bracket);
  expect(await game.leaveTournament('HUBB')).not.toBeNull();
  expect(game.currentActiveGame()).toMatchObject({ code: 'HUBB' });
  fake.stake = true;
  expect(await game.leaveTournament('HUBB')).toBeNull();
  expect(game.currentActiveGame()).toBeNull();
});

it('a guest who signs in leaves the tournament', () => {
  seat(null, 'me');
  fake.handlers['game:away'](bracket);
  fake.switchPlayer();
  expect(fake.left).toContain('tournament HUBB');
  expect(game.currentActiveGame()).toBeNull();
});

it('after an update waits for the tournament to be back, but believes who says you are out', () => {
  vi.useFakeTimers();
  const reconnect = () => {
    fake.handlers['server:restarting'](undefined);
    fake.handlers.connect(undefined);
    seat(null);
    fake.handlers['game:away'](null);
  };
  seat(null);
  fake.handlers['game:away'](bracket);
  reconnect();
  expect(game.currentActiveGame()).toMatchObject({ code: 'HUBB' });
  // Back in time: it stays, until you are out.
  fake.handlers['game:away'](bracket);
  vi.advanceTimersByTime(3 * 60_000);
  expect(game.currentActiveGame()).toMatchObject({ code: 'HUBB' });
  reconnect();
  fake.handlers['game:away'](bracket);
  fake.handlers['game:away'](null);
  expect(game.currentActiveGame()).toBeNull();
  // Never back.
  fake.handlers['game:away'](bracket);
  reconnect();
  vi.advanceTimersByTime(3 * 60_000);
  expect(game.currentActiveGame()).toBeNull();
  vi.useRealTimers();
});
