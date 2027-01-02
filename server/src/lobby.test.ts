import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AirHockeyState, BurracoState, HangmanState, TicTacToeState } from '@veroplay/shared';
import { defaultOptions, games, getGame, type GameId } from '@veroplay/shared';
import { cleanName, Lobby, type Room, type RoomSnapshot } from './lobby';

const setup = () => {
  const hooks = { changed: vi.fn(), finished: vi.fn(), closed: vi.fn(), reacted: vi.fn() };
  return { hooks, lobby: new Lobby(hooks) };
};

const created = (lobby: Lobby, gameId = 'tictactoe', player = 'host') => {
  const res = lobby.create(player, `s-${player}`, 'Host', null, gameId);
  if (!res.ok) throw new Error(res.error);
  return res.value;
};

const join = (lobby: Lobby, room: Room, player: string) => lobby.join(player, `s-${player}`, player, null, room.code);

/** A game of Tic-tac-toe between `host` and `b`, won by `host`. */
const finished = (lobby: Lobby) => {
  const room = created(lobby);
  join(lobby, room, 'b');
  lobby.start('host');
  for (const [player, cell] of [
    ['host', 0],
    ['b', 3],
    ['host', 1],
    ['b', 4],
    ['host', 2],
  ] as const)
    lobby.move(player, { cell });
  expect(room.status).toBe('finished');
  return room;
};

/** Rooms as they come back from the database, where they are kept as JSON. */
const throughJson = <T extends RoomSnapshot | RoomSnapshot[]>(saved: T): T => JSON.parse(JSON.stringify(saved));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('cleanName', () => {
  it('trims and limits names', () => {
    expect(cleanName('  Anna  ')).toBe('Anna');
    expect(cleanName('x'.repeat(30))).toHaveLength(20);
    expect(cleanName('   ')).toBe('Player');
    expect(cleanName(42, 'Guest')).toBe('Guest');
  });
});

describe('rooms', () => {
  it('creates rooms with a 4-letter code', () => {
    const { lobby } = setup();
    const room = created(lobby);
    expect(room.code).toMatch(/^[A-Z]{4}$/);
    expect(room.hostId).toBe('host');
    expect(lobby.roomOf('host')).toBe(room);
    expect(lobby.create('x', 's', 'X', null, 'go')).toEqual({ ok: false, error: 'Unknown game' });
  });

  it('joins with the code in any case', () => {
    const { lobby } = setup();
    const room = created(lobby);
    const res = lobby.join('guest', 's-guest', 'Bea', null, ` ${room.code.toLowerCase()} `);
    expect(res.ok).toBe(true);
    expect(room.players.map((p) => p.name)).toEqual(['Host', 'Bea']);
    expect(lobby.join('x', 's', 'X', null, 'ZZZZ')).toEqual({ ok: false, error: 'Room not found' });
    expect(lobby.join('x', 's', 'X', null, 12)).toEqual({ ok: false, error: 'Invalid code' });
  });

  it("shows players' avatar and frame, updated when they come back", () => {
    const { lobby } = setup();
    const room = created(lobby);
    lobby.join('anna', 's-anna', 'Anna', { avatar: 'cat', frame: 'gold' }, room.code);
    expect(room.view(null).players.map(({ avatar, frame }) => ({ avatar, frame }))).toEqual([
      { avatar: null, frame: null },
      { avatar: 'cat', frame: 'gold' },
    ]);
    lobby.join('anna', 's-anna2', 'Anna', { avatar: 'cat', frame: 'silver' }, room.code);
    expect(room.view(null).players[1]).toMatchObject({ frame: 'silver', connected: true });
  });

  it('shows a new frame right away', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    lobby.join('anna', 's-anna', 'Anna', { avatar: 'cat', frame: null }, room.code);
    hooks.changed.mockClear();
    lobby.setLook('anna', { frame: 'wood' });
    expect(room.view(null).players[1]).toMatchObject({ avatar: 'cat', frame: 'wood' });
    expect(hooks.changed).toHaveBeenCalledExactlyOnceWith(room);
    lobby.setLook('nobody', { frame: 'wood' });
    expect(hooks.changed).toHaveBeenCalledTimes(1);
  });

  it('refuses players when full', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    expect(join(lobby, room, 'c')).toEqual({ ok: false, error: 'The room is full' });
  });

  it('moves a player out of their previous room', () => {
    const { lobby, hooks } = setup();
    const first = created(lobby, 'tictactoe', 'a');
    const second = created(lobby, 'tictactoe', 'b');
    join(lobby, second, 'a');
    expect(lobby.roomOf('a')).toBe(second);
    expect(hooks.closed).toHaveBeenCalledWith(first);
  });

  it('passes the host role on and closes empty rooms', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.leave('host');
    expect(room.hostId).toBe('b');
    lobby.leave('b');
    expect(hooks.closed).toHaveBeenCalledWith(room);
    expect(join(lobby, room, 'c')).toEqual({ ok: false, error: 'Room not found' });
  });

  it('lets the host hand the role over to another player', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    expect(lobby.setHost('b', 'b')).toBe('Only the host can choose a new host');
    expect(lobby.setHost('nobody', 'b')).toBe("You're not in a room");
    for (const wrong of ['c', undefined, {}])
      expect(lobby.setHost('host', wrong)).toBe('This player is no longer in the room');
    expect(room.hostId).toBe('host');

    hooks.changed.mockClear();
    expect(lobby.setHost('host', 'b')).toBeNull();
    expect(room.view(null).hostId).toBe('b');
    expect(hooks.changed).toHaveBeenCalledWith(room);
    expect(lobby.start('host')).toBe('Only the host can start the game');
    expect(lobby.start('b')).toBeNull();
    expect(lobby.setHost('b', 'host')).toBe('Game in progress');
  });

  it('tells what giving up would lose: a game or a marathon, not a waiting room', () => {
    const { lobby } = setup();
    const waiting = lobby.create('g', 's-g', 'G', null, 'tictactoe');
    if (!waiting.ok) throw new Error(waiting.error);
    expect(lobby.atStake('g')).toBe(false);
    join(lobby, waiting.value, 'h');
    lobby.start('g');
    expect(lobby.atStake('g')).toBe(true);
    lobby.giveUp('g');
    expect(lobby.atStake('g')).toBe(false);
    expect(lobby.roomOf('g')).toBeUndefined();

    const marathon = lobby.create('m', 's-m', 'M', null, '', { length: 3 });
    if (!marathon.ok) throw new Error(marathon.error);
    join(lobby, marathon.value, 'n');
    expect(lobby.atStake('m')).toBe(false);
    expect([lobby.pick('m', 'tictactoe'), lobby.pick('n', 'tictactoe')]).toContain(null);
    expect(lobby.atStake('m')).toBe(true);
  });

  it('keeps the host when the other player is away, and in marathons', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.disconnect('b', 's-b');
    expect(lobby.setHost('host', 'b')).toBe('This player is disconnected');

    const marathon = lobby.create('m', 's-m', 'M', null, '', { length: 3 });
    if (!marathon.ok) throw new Error(marathon.error);
    join(lobby, marathon.value, 'n');
    expect(lobby.setHost('m', 'n')).toBe('This room has no host');
  });

  it('removes disconnected players after a grace period', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.disconnect('b', 's-b');
    expect(room.view(null).players[1].connected).toBe(false);
    vi.advanceTimersByTime(29_000);
    expect(lobby.join('b', 's-b2', 'b', null, room.code).ok).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(room.players).toHaveLength(2);
    lobby.disconnect('b', 's-b2');
    vi.advanceTimersByTime(30_000);
    expect(room.players.map((p) => p.id)).toEqual(['host']);
  });

  it('keeps a waiting room open while everyone is away, e.g. sharing its link', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    lobby.disconnect('host', 's-host');
    vi.advanceTimersByTime(5 * 60_000);
    expect(join(lobby, room, 'b').ok).toBe(true);
    expect(lobby.join('host', 's-host2', 'Host', null, room.code).ok).toBe(true);
    expect(room.hostId).toBe('host');
    // Both away: neither is dropped early because the other left first.
    lobby.disconnect('host', 's-host2');
    vi.advanceTimersByTime(10_000);
    lobby.disconnect('b', 's-b');
    vi.advanceTimersByTime(29 * 60_000);
    expect(room.players).toHaveLength(2);
    vi.advanceTimersByTime(60_000);
    expect(hooks.closed).toHaveBeenCalledWith(room);
    expect(join(lobby, room, 'c')).toEqual({ ok: false, error: 'Room not found' });
  });

  it('ignores disconnections of old sockets', () => {
    const { lobby } = setup();
    const room = created(lobby);
    lobby.join('host', 's-new', 'Host', null, room.code);
    lobby.disconnect('host', 's-host');
    expect(room.players[0].socketId).toBe('s-new');
  });

  describe('tabs and devices', () => {
    const onTab = (gameId = 'tictactoe', marathon?: object) => {
      const { lobby } = setup();
      const res = lobby.create('host', 's-host', 'Host', null, gameId, marathon, 'tab');
      if (!res.ok) throw new Error(res.error);
      return { lobby, room: res.value };
    };

    it.each(['lobby', 'playing'])('only the seated tab leaves the room (%s)', (status) => {
      const { lobby, room } = onTab();
      join(lobby, room, 'b');
      if (status === 'playing') lobby.start('host');
      for (const away of [false, true]) {
        if (away) lobby.disconnect('host', 's-host');
        // Another device, or a client older than the tab ids.
        for (const other of ['other', null]) {
          expect(lobby.connect('host', 's-other', other)).toBeUndefined();
          lobby.leave('host', other);
          expect(lobby.roomOf('host')).toBe(room);
          expect(room.status).toBe(status);
        }
      }
      lobby.leave('host', 'tab');
      expect(lobby.roomOf('host')).toBeUndefined();
    });

    it.each([false, true])('leaves on reconnecting after an exit made offline (old socket gone: %s)', (gone) => {
      for (const kind of ['waiting', 'playing', 'marathon']) {
        const { lobby, room } = onTab('tictactoe', kind === 'marathon' ? { length: 5 } : undefined);
        join(lobby, room, 'b');
        if (kind === 'playing') lobby.start('host');
        if (kind === 'marathon') expect(lobby.pick('host', 'tictactoe')).toBeNull();
        if (gone) lobby.disconnect('host', 's-host');
        expect(lobby.connect('host', 's-new', 'tab')).toBe(room);
        lobby.leave('host', 'tab');
        expect(room.players.map((p) => p.id)).toEqual(['b']);
        expect(lobby.create('host', 's-new', 'Host', null, 'tictactoe', undefined, 'tab').ok).toBe(true);
      }
    });

    it('gives up a game whose tab is gone to start another', () => {
      const { lobby, room } = onTab();
      join(lobby, room, 'b');
      lobby.start('host');
      expect(lobby.create('host', 's2', 'Host', null, 'tictactoe', undefined, 'other').ok).toBe(false);
      lobby.disconnect('host', 's-host');
      expect(lobby.create('host', 's2', 'Host', null, 'tictactoe', undefined, 'other').ok).toBe(true);
      expect(room.status).toBe('lobby');
    });

    it('leaves on purpose from a tab that lost the seat', () => {
      const { lobby, room } = onTab();
      join(lobby, room, 'b');
      lobby.start('host');
      lobby.join('host', 's2', 'Host', null, room.code, 'other');
      lobby.leave('host', 'tab', 'ZZZZ');
      expect(room.status).toBe('playing');
      lobby.leave('host', 'tab', room.code);
      expect(lobby.roomOf('host')).toBeUndefined();
      expect(room.status).toBe('lobby');
    });

    it('knows the game to go back to, while no tab is in it', () => {
      const { lobby, room } = onTab();
      join(lobby, room, 'b');
      lobby.disconnect('host', 's-host');
      expect(lobby.awayGame('host')).toBeNull(); // only waiting
      lobby.start('host');
      expect(lobby.awayGame('host')).toEqual({ code: room.code, gameId: 'tictactoe' });
      expect(lobby.awayGame('b')).toBeNull();
      expect(lobby.awayGame('nobody')).toBeNull();
      lobby.join('host', 's2', 'Host', null, room.code, 'other');
      expect(lobby.awayGame('host')).toBeNull();

      const marathon = onTab('tictactoe', { length: 5 });
      join(marathon.lobby, marathon.room, 'b');
      marathon.lobby.pick('host', 'tictactoe');
      marathon.lobby.disconnect('host', 's-host');
      expect(marathon.lobby.awayGame('host')).toEqual({ code: marathon.room.code, gameId: null });
    });

    it('remembers the tab after a restart', () => {
      const { lobby, room } = onTab();
      const next = setup().lobby;
      expect(next.restore(throughJson(room.snapshot()))).toBe(true);
      next.leave('host', 'other');
      expect(next.connect('host', 's2', 'tab')?.code).toBe(room.code);
      expect(lobby.roomOf('host')).toBe(room);
    });
  });

  it('frees the seat of who is still away once someone is back', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.disconnect('b', 's-b');
    lobby.disconnect('host', 's-host');
    vi.advanceTimersByTime(5 * 60_000);
    expect(room.players).toHaveLength(2);
    lobby.connect('host', 's-host2');
    vi.advanceTimersByTime(30_000);
    expect(room.players.map((p) => p.id)).toEqual(['host']);
    expect(join(lobby, room, 'c').ok).toBe(true);
  });

  it('counts spectators', () => {
    const { lobby } = setup();
    const room = created(lobby);
    expect(lobby.watch('tv', room.code.toLowerCase()).ok).toBe(true);
    expect(room.view(null).spectators).toBe(1);
    lobby.unwatch('tv');
    expect(room.spectators.size).toBe(0);
  });
});

describe('options', () => {
  it('lets only the host change them, cleaning the values', () => {
    const { lobby } = setup();
    const room = created(lobby, 'briscola');
    join(lobby, room, 'b');
    expect(room.options).toEqual({ match: 'single', showPoints: false });
    expect(lobby.setOptions('b', { showPoints: true })).toBe('Only the host can change the rules');
    expect(lobby.setOptions('host', { showPoints: true, cheat: true })).toBeNull();
    expect(room.options).toEqual({ match: 'single', showPoints: true });
    expect(lobby.setOptions('nobody', {})).toBe("You're not in a room");
  });
});

describe('games', () => {
  it('checks who can start', () => {
    const { lobby } = setup();
    const room = created(lobby);
    expect(lobby.start('host')).toBe('At least 2 players are needed');
    join(lobby, room, 'b');
    expect(lobby.start('b')).toBe('Only the host can start the game');
    expect(lobby.start('host')).toBeNull();
    expect(room.status).toBe('playing');
    expect(lobby.start('host')).toBe('Game already in progress');
    expect(join(lobby, room, 'c')).toEqual({ ok: false, error: 'Game already in progress' });
  });

  it('applies the rules on the number of players', () => {
    const { lobby } = setup();
    const room = created(lobby, 'briscola');
    join(lobby, room, 'b');
    join(lobby, room, 'c');
    expect(lobby.start('host')).toMatch(/2 or 4/);
  });

  it('plays a game, reports the result and rotates the first player', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.start('host');
    expect(lobby.move('b', { cell: 0 })).toBe("It's not your turn");
    vi.advanceTimersByTime(90_000);
    for (const [player, cell] of [
      ['host', 0],
      ['b', 3],
      ['host', 1],
      ['b', 4],
    ] as const) {
      expect(lobby.move(player, { cell })).toBeNull();
    }
    expect(hooks.finished).not.toHaveBeenCalled();
    expect(lobby.move('host', { cell: 2 })).toBeNull();
    expect(room.status).toBe('finished');
    expect(hooks.finished).toHaveBeenCalledWith(
      room,
      [
        { playerId: 'host', outcome: 'win', points: 2 },
        { playerId: 'b', outcome: 'loss', points: 0 },
      ],
      90,
    );
    expect(room.view('host').awarded).toEqual({ host: 2, b: 0 });
    expect(lobby.move('b', { cell: 5 })).toBe('No game in progress');

    // The rematch starts once everyone asked for it, whoever asks first.
    expect(lobby.start('b')).toBeNull();
    expect(room.status).toBe('finished');
    expect(room.view('host').rematch).toEqual(['b']);
    // Everyone asked: back to the lobby, where the host can change the rules.
    expect(lobby.rematch('host', true)).toBeNull();
    expect(room.status).toBe('lobby');
    expect(room.result).toBeNull();
    expect(room.view('host').rematch).toEqual([]);
    expect(lobby.start('b')).toBe('Only the host can start the game');
    expect(lobby.start('host')).toBeNull();
    expect((room.state as TicTacToeState).players).toEqual(['b', 'host']);
  });

  it('lets a player take back the rematch request', () => {
    const { lobby } = setup();
    const room = finished(lobby);
    expect(lobby.rematch('b', true)).toBeNull();
    expect(lobby.rematch('b', false)).toBeNull();
    expect(room.view('b').rematch).toEqual([]);
    expect(lobby.rematch('host', true)).toBeNull();
    expect(room.status).toBe('finished');
    expect(lobby.rematch('b', true)).toBeNull();
    expect(room.status).toBe('lobby');
    expect(lobby.rematch('b', true)).toBe('No finished game');
  });

  it('keeps the others on the result when a player leaves after the game', () => {
    const { lobby } = setup();
    const room = finished(lobby);
    lobby.rematch('host', true);
    lobby.leave('b');
    expect(room.status).toBe('finished');
    expect(room.result).not.toBeNull();
    expect(room.view('host').rematch).toEqual([]);
    expect(room.view('host').gone).toEqual([expect.objectContaining({ id: 'b', name: 'b', connected: false })]);
    expect(lobby.rematch('host', true)).toBe('At least 2 players are needed');
    // Someone who didn't play and leaves again isn't listed.
    join(lobby, room, 'x');
    lobby.leave('x');
    expect(room.view('host').gone.map((p) => p.id)).toEqual(['b']);
    // A restart keeps who left.
    const copy = new Lobby(setup().hooks);
    expect(copy.restore(room.snapshot())).toBe(true);
    expect(
      copy
        .roomOf('host')!
        .view('host')
        .gone.map((p) => p.id),
    ).toEqual(['b']);
    // Someone new takes the seat: everyone asks again.
    join(lobby, room, 'c');
    expect(room.view('host').rematch).toEqual([]);
    expect(lobby.rematch('c', true)).toBeNull();
    expect(lobby.rematch('host', true)).toBeNull();
    expect(room.status).toBe('lobby');
    expect(room.view('host').gone).toEqual([]);
  });

  it.each(['boardrent', 'habanero'])('goes on when a player already out of %s leaves', (gameId) => {
    const { lobby, hooks } = setup();
    const room = created(lobby, gameId);
    join(lobby, room, 'b');
    join(lobby, room, 'c');
    join(lobby, room, 'd');
    lobby.start('host');
    const state = room.state as { players: string[]; alive: boolean[] };
    state.alive[state.players.indexOf('c')] = false;
    state.alive[state.players.indexOf('host')] = false;
    lobby.leave('c');
    expect(room.status).toBe('playing');
    expect(room.view('b').gone).toEqual([expect.objectContaining({ id: 'c', name: 'c' })]);
    // The room is full until the end, but whoever left is free to play elsewhere.
    expect(join(lobby, room, 'c').ok).toBe(false);
    expect(lobby.create('c', 's-c', 'c', null, 'tictactoe').ok).toBe(true);
    // The host can leave too: somebody else becomes the host.
    lobby.leave('host');
    expect([room.status, room.hostId]).toEqual(['playing', 'b']);
    expect(hooks.finished).not.toHaveBeenCalled();
    // Who is still playing interrupts the game, as always.
    lobby.leave('b');
    expect([room.status, room.state, room.gone]).toEqual(['lobby', null, []]);
  });

  it("doesn't count telling the others about an offer as a move", () => {
    const { lobby, hooks } = setup();
    const room = created(lobby, 'boardrent');
    join(lobby, room, 'b');
    lobby.start('host');
    for (const id of ['host', 'b']) lobby.move(id, { type: 'ready' });
    const { turnAt, movedAt } = room;
    const seconds = room.clock.seconds;
    vi.advanceTimersByTime(60_000);
    hooks.changed.mockClear();
    const turn = room.game.currentPlayer(room.state)!;
    expect(lobby.move(turn, { type: 'writing', on: true })).toBeNull();
    expect(hooks.changed).toHaveBeenCalled();
    expect([room.turnAt, room.movedAt, room.clock.seconds]).toEqual([turnAt, movedAt, seconds]);
  });

  it('pauses the game clock while nobody moves (anti-AFK)', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.start('host');
    for (const [player, cell] of [
      ['host', 0],
      ['b', 3],
      ['host', 1],
      ['b', 4],
    ] as const) {
      vi.advanceTimersByTime(60_000);
      expect(lobby.move(player, { cell })).toBeNull();
    }
    // Left open for an hour: only IDLE_SECONDS count.
    vi.advanceTimersByTime(60 * 60_000);
    expect(lobby.move('host', { cell: 2 })).toBeNull();
    expect(hooks.finished).toHaveBeenCalledWith(room, expect.any(Array), 4 * 60 + 120);
    lobby.rematch('host', true);
    lobby.rematch('b', true);
    expect(room.view('host').awarded).toBeNull();
    lobby.start('host');
  });

  it('applies the time limits of a game', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby, 'hangman');
    join(lobby, room, 'b');
    lobby.setOptions('host', { mode: 'system', timer: 'letter' });
    lobby.start('host');
    const misses = () => (room.state as HangmanState).boards.map((b) => b.misses);
    vi.advanceTimersByTime(19_999);
    expect(misses()).toEqual([0, 0]);
    vi.advanceTimersByTime(1);
    expect(misses()).toEqual([1, 1]);
    vi.advanceTimersByTime(5 * 20_000);
    expect(room.status).toBe('finished');
    // Nobody moved: the time limits don't count as active time.
    expect(hooks.finished).toHaveBeenCalledWith(room, expect.any(Array), 0);
    expect(room.result).toEqual({ winners: [] });
    vi.advanceTimersByTime(60_000);
    expect(misses()).toEqual([6, 6]);
  });

  it('sends each player only their own view', () => {
    const { lobby } = setup();
    const room = created(lobby, 'briscola');
    join(lobby, room, 'b');
    lobby.start('host');
    const view = room.view('host').state as { me: number; hand: unknown[] };
    expect(view.me).toBe(0);
    expect(view.hand).toHaveLength(3);
    expect(room.view('host').state).not.toHaveProperty('hands');
  });

  it('stops the game when a player leaves', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.start('host');
    lobby.leave('b');
    expect(room.status).toBe('lobby');
    expect(room.state).toBeNull();
  });
});

describe('length of a game', () => {
  it('goes on while a player is away, and stops at the end', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    expect(room.view('host').playedMs).toBeNull();
    lobby.start('host');
    lobby.move('host', { cell: 0 });
    lobby.disconnect('b', 's-b');
    vi.advanceTimersByTime(20_000);
    lobby.connect('b', 's-b2');
    expect(room.view('b').playedMs).toBe(20_000);
    for (const [player, cell] of [
      ['b', 3],
      ['host', 1],
      ['b', 4],
      ['host', 2],
    ] as const)
      lobby.move(player, { cell });
    vi.advanceTimersByTime(60_000);
    expect(room.view(null).playedMs).toBe(20_000);
    // The rematch starts from zero.
    lobby.rematch('host', true);
    lobby.rematch('b', true);
    expect(room.view('b').playedMs).toBeNull();
    lobby.start('host');
    expect(room.view('b').playedMs).toBe(0);
  });

  it('goes on across a restart of the server', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.start('host');
    vi.advanceTimersByTime(5000);
    const saved = throughJson(room.snapshot());
    vi.advanceTimersByTime(10_000);
    const next = setup().lobby;
    expect(next.restore(saved)).toBe(true);
    expect(next.roomOf('host')!.view('host').playedMs).toBe(15_000);
    // Saved by an older server: unknown.
    const { startedAt: _, ...old } = saved;
    const older = setup().lobby;
    expect(older.restore(old)).toBe(true);
    expect(older.roomOf('host')!.view('host').playedMs).toBeNull();
  });
});

describe('invites', () => {
  it('invites into a room that has room', () => {
    const { lobby } = setup();
    const room = created(lobby);
    expect(lobby.invite('nobody', 'b')).toEqual({ ok: false, error: "You're not in a room" });
    expect(lobby.invite('host', 'b')).toEqual({ ok: true, value: room });
    expect(lobby.decline('b', room.code)).toBe('host');
    expect(lobby.decline('b', room.code)).toBeNull();
    join(lobby, room, 'b');
    expect(lobby.invite('host', 'b')).toEqual({ ok: false, error: 'Already in the room' });
    expect(lobby.invite('host', 'c')).toEqual({ ok: false, error: 'The room is full' });
  });

  it('seats a friend invited as partner in the same team', () => {
    const { lobby } = setup();
    const room = created(lobby, 'briscola');
    expect(lobby.invite('host', 'friend', true).ok).toBe(true);
    join(lobby, room, 'friend');
    join(lobby, room, 'b');
    expect(room.view('host').teams).toBeNull();
    join(lobby, room, 'c');
    expect(room.players.map((p) => p.id)).toEqual(['host', 'b', 'friend', 'c']);
    expect(room.view('host').teams).toEqual([0, 1, 0, 1]);
    // Still partners in every rematch, whoever starts.
    lobby.start('host');
    lobby.leave('c');
    expect(room.status).toBe('lobby');
    join(lobby, room, 'd');
    expect(room.players.map((p) => p.id)).toEqual(['host', 'b', 'friend', 'd']);
  });

  it("doesn't pull a player out of a game in progress", () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.start('host');
    expect(lobby.create('b', 's-b', 'B', null, 'tictactoe')).toEqual({
      ok: false,
      error: 'Finish the game in progress first',
    });
    const other = created(lobby, 'tictactoe', 'c');
    expect(join(lobby, other, 'b')).toEqual({ ok: false, error: 'Finish the game in progress first' });
    // Coming back to the same room is fine, and leaving first frees the player.
    expect(join(lobby, room, 'b').ok).toBe(true);
    lobby.leave('b');
    expect(join(lobby, other, 'b').ok).toBe(true);
  });

  it('lets the variants turn the teams on and off (Domino)', () => {
    const { lobby } = setup();
    const room = created(lobby, 'domino');
    expect(lobby.invite('host', 'friend', true).ok).toBe(true);
    join(lobby, room, 'friend');
    join(lobby, room, 'b');
    join(lobby, room, 'c');
    expect(room.view('host').teams).toEqual([0, 1, 0, 1]);
    expect(room.players.map((p) => p.id)).toEqual(['host', 'b', 'friend', 'c']);
    expect(lobby.setOptions('host', { ...room.options, teams: 'all' })).toBeNull();
    expect(room.view('host').teams).toBeNull();
    lobby.start('host');
    expect(room.view('host').teams).toBeNull();
  });

  it('ignores the team in games without teams', () => {
    const { lobby } = setup();
    const room = created(lobby, 'tictactoe');
    lobby.invite('host', 'b', true);
    expect(room.invites.get('b')).toEqual({ from: 'host', team: false });
  });
});

describe('reactions', () => {
  it('sends valid reactions to the room', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    expect(lobby.react('b', '👍', 1000)).toBeNull();
    expect(hooks.reacted).toHaveBeenCalledWith(room, 'b', '👍');
    expect(lobby.react('host', 'goodLuck', 1000)).toBeNull();
    expect(hooks.reacted).toHaveBeenLastCalledWith(room, 'host', 'goodLuck');
  });

  it('refuses free text and players outside a room', () => {
    const { lobby, hooks } = setup();
    created(lobby);
    expect(lobby.react('host', 'hello there')).toBe('Invalid reaction');
    expect(lobby.react('host', 'toString')).toBe('Invalid reaction');
    expect(lobby.react('host', 42)).toBe('Invalid reaction');
    expect(lobby.react('nobody', '👍')).toBe("You're not in a room");
    expect(hooks.reacted).not.toHaveBeenCalled();
  });

  it('limits each player to one reaction every 2.5 seconds, with some leeway', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    expect(lobby.react('host', '🔥', 10_000)).toBeNull();
    expect(lobby.react('host', '🔥', 11_900)).toBe('Wait a moment');
    expect(lobby.react('b', '🔥', 11_900)).toBeNull();
    // A second one sent after 2.5 s can arrive a bit earlier than that.
    expect(lobby.react('host', '🔥', 12_100)).toBeNull();
    expect(hooks.reacted).toHaveBeenCalledTimes(3);
  });
});

describe('real-time games', () => {
  it('applies moves quietly and sends the table at every tick', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby, 'airhockey', 'a');
    join(lobby, room, 'b');
    expect(lobby.start('a')).toBeNull();
    hooks.changed.mockClear();
    expect(lobby.move('a', { x: 0.3, y: 1.2 })).toBeNull();
    expect(hooks.changed).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(hooks.changed.mock.calls.length).toBeGreaterThanOrEqual(2);
    const s = room.state as AirHockeyState;
    expect(s.mallets[0].x).toBeCloseTo(0.3);
    expect(s.mallets[0].y).toBeCloseTo(1.2);
  });

  it('ends the game when a tick scores the last goal', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby, 'airhockey', 'a');
    join(lobby, room, 'b');
    lobby.start('a');
    const s = room.state as AirHockeyState;
    // The puck flying into the top goal, the mallets out of the way.
    const aside = (y: number) => ({ x: 0.1, y, vx: 0, vy: 0, tx: 0.1, ty: y });
    room.state = {
      ...s,
      score: [6, 0],
      serveAt: null,
      puck: { x: 0.5, y: 0.3, vx: 0, vy: -3 },
      mallets: [aside(1.5), aside(0.1)],
    };
    vi.advanceTimersByTime(500);
    expect(room.status).toBe('finished');
    expect(room.result).toEqual({ winners: ['a'] });
    expect(hooks.finished).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(500);
    expect(hooks.finished).toHaveBeenCalledOnce();
  });

  it('interrupts a game nobody plays any more, without points', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby, 'airhockey', 'a');
    join(lobby, room, 'b');
    lobby.start('a');
    vi.advanceTimersByTime(60_000);
    lobby.move('b', { x: 0.5, y: 0.3 });
    vi.advanceTimersByTime(110_000);
    expect(room.status).toBe('playing');
    vi.advanceTimersByTime(15_000);
    expect(room.status).toBe('lobby');
    expect(room.state).toBeNull();
    expect(hooks.finished).not.toHaveBeenCalled();
    hooks.changed.mockClear();
    vi.advanceTimersByTime(1000);
    expect(hooks.changed).not.toHaveBeenCalled();
  });

  it('stands still while a player is away, then serves again', () => {
    const { lobby, hooks } = setup();
    const room = created(lobby, 'airhockey', 'a');
    join(lobby, room, 'b');
    lobby.start('a');
    vi.advanceTimersByTime(2000);
    lobby.disconnect('b', 's-b');
    hooks.changed.mockClear();
    vi.advanceTimersByTime(30_000);
    // One update when it stops, none while it waits.
    expect(hooks.changed).toHaveBeenCalledOnce();
    const held = room.state as AirHockeyState;
    expect(held.score).toEqual([0, 0]);
    expect(held.puck).toMatchObject({ x: 0.5, y: 0.8, vx: 0, vy: 0 });
    expect(held.serveAt).not.toBeNull();
    lobby.join('b', 's-b2', 'b', null, room.code);
    vi.advanceTimersByTime(2000);
    const s = room.state as AirHockeyState;
    expect(s.serveAt).toBeNull();
    expect(s.puck.vy).not.toBe(0);
  });
});

describe('computer players', () => {
  it('fills the empty seats of a Burraco in pairs and plays their turns', () => {
    const { lobby } = setup();
    const room = created(lobby, 'burraco');
    join(lobby, room, 'b');
    expect(lobby.setOptions('host', { format: '2v2', pairing: 'together' })).toBeNull();
    expect(lobby.start('host')).toBeNull();
    let s = room.state as BurracoState;
    expect(s.seats).toEqual(['host', 'cpu1', 'b', 'cpu2']);
    expect(lobby.move('host', { type: 'draw' })).toBeNull();
    s = room.state as BurracoState;
    expect(lobby.move('host', { type: 'discard', card: s.hands[0][0].id })).toBeNull();
    expect((room.state as BurracoState).turn).toBe(1);
    // The computer's turn goes on by itself, step by step.
    vi.advanceTimersByTime(20_000);
    expect((room.state as BurracoState).turn).toBe(2);
  });

  it('refuses 1 against 1 with more than 2 players', () => {
    const { lobby } = setup();
    const room = created(lobby, 'burraco');
    join(lobby, room, 'b');
    join(lobby, room, 'c');
    expect(lobby.start('host')).toBe('1 vs 1 is for 2 players: choose 2 vs 2');
  });
});

describe('marathon', () => {
  const marathonRoom = (lobby: Lobby, length: unknown = 3) => {
    const res = lobby.create('host', 's-host', 'Host', null, 'ignored', { length, lang: 'en' });
    if (!res.ok) throw new Error(res.error);
    join(lobby, res.value, 'guest');
    return res.value;
  };

  /** Plays the current game of Tic-tac-toe so that whoever starts wins, and returns them. */
  const winTicTacToe = (lobby: Lobby, room: Room, think = 0) => {
    const first = room.game.currentPlayer(room.state)!;
    const second = room.players.find((p) => p.id !== first)!.id;
    for (const [player, cell] of [
      [first, 0],
      [second, 3],
      [first, 1],
      [second, 4],
      [first, 2],
    ] as const) {
      vi.advanceTimersByTime(think);
      expect(lobby.move(player, { cell })).toBeNull();
    }
    return first;
  };

  it('refuses invalid lengths and seats two players only', () => {
    const { lobby } = setup();
    expect(lobby.create('x', 's', 'X', null, 'tictactoe', { length: 4 })).toEqual({
      ok: false,
      error: 'Invalid marathon',
    });
    const room = marathonRoom(lobby);
    expect(room.view(null)).toMatchObject({
      minPlayers: 2,
      maxPlayers: 2,
      marathon: { length: 3, picks: [], outcome: null },
    });
    expect(join(lobby, room, 'third')).toEqual({ ok: false, error: 'The room is full' });
  });

  it('plays each game with the rules chosen by whoever picked it', () => {
    const { lobby } = setup();
    const room = marathonRoom(lobby);
    expect(lobby.pick('host', 'tictactoe')).toBeNull();
    expect(lobby.pick('guest', 'line4', { mode: 'big', size: 'bogus', timer: 'turn15' })).toBeNull();
    expect(lobby.pick('host', 'hangman', { mode: 'custom' })).toBeNull();
    const { options } = room.view(null).marathon!;
    expect(options[1]).toMatchObject({ mode: 'big', size: '9x7', timer: 'turn15' });
    // Words in the marathon's language, unless the picker chose another.
    expect(options[2]).toMatchObject({ mode: 'custom', lang: 'en' });

    lobby.start('host');
    winTicTacToe(lobby, room);
    expect(lobby.start('guest')).toBeNull();
    expect(room.gameId).toBe('line4');
    expect(room.options).toMatchObject({ mode: 'big', timer: 'turn15' });
  });

  it('drafts in turns, then plays the queue and pays the bonus', () => {
    const hooks = { changed: vi.fn(), finished: vi.fn(), closed: vi.fn(), reacted: vi.fn(), marathonWon: vi.fn() };
    const lobby = new Lobby(hooks);
    const room = marathonRoom(lobby);
    expect(lobby.start('host')).toBe("Pick the marathon's games first");
    expect(lobby.pick('guest', 'tictactoe')).toBe("It's not your turn to pick");
    expect(lobby.pick('host', 'snake')).toBe('Unknown game');
    expect(lobby.pick('host', 'tictactoe')).toBeNull();
    expect(lobby.pick('guest', 'tictactoe')).toBe('This game has already been picked');
    expect(lobby.pick('guest', 'hangman')).toBeNull();
    expect(lobby.pick('host', 'line4')).toBeNull();
    expect(lobby.setOptions('host', {})).toBe('In a marathon, the rules are chosen together with the game');

    expect(lobby.start('guest')).toBeNull();
    expect(room.gameId).toBe('tictactoe');
    const winner = winTicTacToe(lobby, room);
    expect(room.view(null).marathon).toMatchObject({ results: [winner], outcome: null });
    expect(room.view(null).marathon!.points[winner]).toBeGreaterThan(0);

    // The next game is the next one in the queue, in the chosen language.
    expect(lobby.start('host')).toBeNull();
    expect(room.gameId).toBe('hangman');
    expect((room.state as HangmanState).lang).toBe('en');
    // Say the same player won it too: 2 out of 3, it's over.
    room.status = 'finished';
    room.marathon!.results.push(winner);
    room.marathon!.seconds = 600;
    expect(room.view(null).marathon!.outcome).toEqual({ winner, bonus: 15 });
    // Starting again opens a new draft.
    expect(lobby.start('host')).toBeNull();
    expect(room.view(null).marathon).toMatchObject({ picks: [], results: [] });
    expect(hooks.marathonWon).not.toHaveBeenCalled();
  });

  it('ends early once the leader cannot be caught', () => {
    const hooks = { changed: vi.fn(), finished: vi.fn(), closed: vi.fn(), reacted: vi.fn(), marathonWon: vi.fn() };
    const lobby = new Lobby(hooks);
    const room = marathonRoom(lobby);
    for (const [p, g] of [
      ['host', 'line4'],
      ['guest', 'tictactoe'],
      ['host', 'memory'],
    ] as const)
      lobby.pick(p, g);
    room.marathon!.picks = ['tictactoe', 'tictactoe', 'tictactoe'];
    lobby.start('host');
    // 20 s a move: each game lasts long enough for the bonus.
    const a = winTicTacToe(lobby, room, 20_000);
    lobby.start('host');
    // Who starts alternates: make the same player win again.
    const b =
      room.game.currentPlayer(room.state) === a
        ? winTicTacToe(lobby, room, 20_000)
        : (() => {
            const first = room.game.currentPlayer(room.state)!;
            for (const [player, cell] of [
              [first, 0],
              [a, 3],
              [first, 1],
              [a, 4],
              [first, 8],
              [a, 5],
            ] as const) {
              vi.advanceTimersByTime(20_000);
              lobby.move(player, { cell });
            }
            return a;
          })();
    expect(b).toBe(a);
    expect(room.view(null).marathon!.outcome).toEqual({ winner: a, bonus: 15 });
    expect(hooks.marathonWon).toHaveBeenCalledWith(room, a, 15);
  });

  it('pays no bonus for a marathon of lightning games', () => {
    const hooks = { changed: vi.fn(), finished: vi.fn(), closed: vi.fn(), reacted: vi.fn(), marathonWon: vi.fn() };
    const lobby = new Lobby(hooks);
    const room = marathonRoom(lobby);
    for (const [p, g] of [
      ['host', 'line4'],
      ['guest', 'tictactoe'],
      ['host', 'memory'],
    ] as const)
      lobby.pick(p, g);
    room.marathon!.picks = ['tictactoe', 'tictactoe', 'tictactoe'];
    lobby.start('host');
    winTicTacToe(lobby, room);
    lobby.start('host');
    winTicTacToe(lobby, room);
    lobby.start('host');
    winTicTacToe(lobby, room);
    expect(room.view(null).marathon!.outcome).toMatchObject({ bonus: 0 });
    expect(hooks.marathonWon).not.toHaveBeenCalled();
  });

  it('waits for a player who drops between two games', () => {
    const { lobby } = setup();
    const room = marathonRoom(lobby);
    lobby.pick('host', 'tictactoe');
    lobby.disconnect('guest', 's-guest');
    vi.advanceTimersByTime(60_000);
    expect(room.player('guest')).toBeDefined();
    expect(room.view(null).marathon!.picks).toEqual(['tictactoe']);
  });

  it('starts over when a player leaves', () => {
    const { lobby } = setup();
    const room = marathonRoom(lobby, 5);
    lobby.pick('host', 'tictactoe');
    lobby.leave('guest');
    expect(room.view(null).marathon).toMatchObject({ length: 5, picks: [], results: [] });
    expect(room.status).toBe('lobby');
  });
});

describe('restart', () => {
  /** Freezes a lobby and restores its rooms, through JSON as in the database, in a new one. */
  const restart = (lobby: Lobby) => {
    const saved = throughJson(lobby.freeze());
    const next = setup();
    for (const s of saved) expect(next.lobby.restore(s)).toBe(true);
    return next;
  };

  it('stops changes once frozen', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.start('host');
    lobby.freeze();
    const updating = 'Server updating, try again shortly';
    expect(lobby.move('host', { cell: 0 })).toBe(updating);
    expect(lobby.create('c', 's-c', 'C', null, 'tictactoe')).toEqual({ ok: false, error: updating });
    lobby.disconnect('b', 's-b');
    lobby.leave('host');
    vi.advanceTimersByTime(60 * 60_000);
    expect(room.players.map((p) => [p.id, p.socketId])).toEqual([
      ['host', 's-host'],
      ['b', 's-b'],
    ]);
  });

  it('restores a game in progress, with its players away until they reconnect', () => {
    const { lobby } = setup();
    const room = created(lobby, 'tictactoe');
    join(lobby, room, 'b');
    lobby.start('host');
    const { players, turn } = room.state as TicTacToeState;
    const first = players[turn];
    expect(lobby.move(first, { cell: 4 })).toBeNull();
    const next = restart(lobby);
    const restored = next.lobby.roomOf('host')!;
    expect(restored.code).toBe(room.code);
    expect(restored.status).toBe('playing');
    expect(restored.state).toEqual(room.state);
    expect(restored.view(null).players.map((p) => p.connected)).toEqual([false, false]);

    const other = first === 'host' ? 'b' : 'host';
    expect(next.lobby.connect(other, 's2')).toBe(restored);
    expect(next.lobby.move(other, { cell: 0 })).toBeNull();
    // Rejoining by code works too (the client does it on reconnect).
    expect(next.lobby.join(first, 's3', 'X', null, room.code).ok).toBe(true);
    expect(restored.view(null).players.map((p) => p.connected)).toEqual([true, true]);
  });

  it('frees the seats of players who never come back', () => {
    const { lobby } = setup();
    const room = created(lobby, 'tictactoe');
    join(lobby, room, 'b');
    lobby.start('host');
    const next = restart(lobby);
    next.lobby.connect('host', 's2');
    vi.advanceTimersByTime(10 * 60_000);
    expect(next.lobby.roomOf('b')).toBeUndefined();
    expect(next.lobby.roomOf('host')!.status).toBe('lobby');
  });

  it('gives players time to reconnect before a time limit expires', () => {
    const { lobby } = setup();
    const room = created(lobby, 'hangman');
    join(lobby, room, 'b');
    lobby.setOptions('host', { mode: 'system', timer: 'letter' });
    lobby.start('host');
    vi.advanceTimersByTime(15_000);
    // Down for 10 s: the 20 s limit has passed.
    const saved = throughJson(lobby.freeze());
    vi.advanceTimersByTime(10_000);
    const next = setup();
    next.lobby.restore(saved[0]);
    const misses = () => (next.lobby.roomOf('host')!.state as HangmanState).boards.map((b) => b.misses);
    vi.advanceTimersByTime(19_000);
    expect(misses()).toEqual([0, 0]);
    vi.advanceTimersByTime(1_000);
    expect(misses()).toEqual([1, 1]);
  });

  it('keeps marathons, waiting rooms and teams', () => {
    const { lobby } = setup();
    const res = lobby.create('host', 's-host', 'Host', null, null, { length: 3 });
    if (!res.ok) throw new Error(res.error);
    join(lobby, res.value, 'b');
    const marathon = res.value.view(null).marathon;
    const waiting = created(lobby, 'briscola', 'c');
    lobby.setOptions('c', { showPoints: true });
    expect(waiting.options).toMatchObject({ showPoints: true });
    const next = restart(lobby);
    expect(next.lobby.roomOf('b')!.view(null).marathon).toEqual(marathon);
    const room = next.lobby.roomOf('c')!;
    expect(room.code).toBe(waiting.code);
    expect(room.options).toEqual(waiting.options);
  });

  it("refuses rooms that clash with this server's games, or with unknown games", () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    const [saved] = lobby.freeze();
    const next = setup();
    const busy = created(next.lobby, 'tictactoe', 'host');
    join(next.lobby, busy, 'c');
    next.lobby.start('host');
    expect(next.lobby.restore(saved)).toBe(false);
    expect(() => setup().lobby.restore({ ...saved, gameId: 'go' as never })).toThrow(/unknown game/);
    const taken = setup();
    taken.lobby.restore({ ...saved, code: 'ABCD' });
    expect(taken.lobby.restore({ ...saved, players: [{ ...saved.players[0], id: 'z' }], code: 'ABCD' })).toBe(false);
  });

  it('refuses rooms saved in another format, whose names the rules no longer know', () => {
    const { lobby } = setup();
    const room = created(lobby, 'habanero');
    join(lobby, room, 'b');
    lobby.start('host');
    const [{ version, ...old }] = lobby.freeze();
    const next = setup().lobby;
    expect(() => next.restore(old)).toThrow(/format 1/);
    expect(() => next.restore({ ...old, version: version! + 1 })).toThrow(/format/);
    expect(next.roomOf('host')).toBeUndefined();
    expect(next.restore({ ...old, version })).toBe(true);
  });

  it('refuses a game the rules can not go on with, instead of failing at its next time limit', () => {
    const { lobby } = setup();
    const room = created(lobby, 'habanero');
    join(lobby, room, 'b');
    lobby.start('host');
    const [saved] = lobby.freeze();
    // A card just played, saved without what the rules look for.
    const state = { ...(saved.state as object), phase: 'pending', pending: { player: 0, card: null }, deadline: 1 };
    const next = setup().lobby;
    expect(() => next.restore({ ...saved, state })).toThrow();
    expect(next.has(room.code)).toBe(false);
    expect(next.roomOf('host')).toBeUndefined();
  });

  it('takes a player waiting in another room back to their game', () => {
    const { lobby } = setup();
    const room = created(lobby);
    join(lobby, room, 'b');
    lobby.start('host');
    const [saved] = lobby.freeze();
    const next = setup();
    // Opened during the deploy, on the new server.
    const waiting = created(next.lobby, 'briscola', 'b');
    expect(next.lobby.restore(saved)).toBe(true);
    expect(next.lobby.roomOf('b')!.code).toBe(room.code);
    expect(next.lobby.has(waiting.code)).toBe(false);
  });

  it('restores a room only once', () => {
    const { lobby } = setup();
    const room = created(lobby);
    const [saved] = lobby.freeze();
    const next = setup();
    expect(next.lobby.restore(saved)).toBe(true);
    expect(next.lobby.restore(saved)).toBe(false);
    expect(next.lobby.roomOf('host')!.code).toBe(room.code);
  });
});

describe('drawpass', () => {
  it('gives the reveal to the host of the room, also after a rematch, and the same points to everyone', () => {
    const { lobby } = setup();
    const room = created(lobby, 'drawpass');
    for (const p of ['b', 'c']) join(lobby, room, p);
    for (let round = 0; round < 2; round++) {
      lobby.start('host');
      for (let turn = 0; turn < 3; turn++)
        for (const p of ['host', 'b', 'c'])
          expect(
            lobby.move(p, turn === 1 ? { turn, strokes: [{ c: 1, w: 0, p: [1, 1] }] } : { turn, text: p }),
          ).toBeNull();
      expect(lobby.move('b', { nav: 'next' })).toMatch(/host/);
      for (let i = 0; i < 9; i++) expect(lobby.move('host', { nav: 'next' })).toBeNull();
      expect(room.status).toBe('finished');
      expect(room.result).toEqual({ winners: [] });
      expect(new Set(Object.values(room.awarded!)).size).toBe(1);
      for (const p of ['host', 'b', 'c']) lobby.rematch(p, true);
    }
  });

  it('starts Macaron only with 3 players, and gives 5 points a turn to everyone', () => {
    const { lobby } = setup();
    const room = created(lobby, 'drawpass');
    join(lobby, room, 'b');
    lobby.setOptions('host', { mode: 'macaron' });
    expect(lobby.start('host')).toMatch(/at least 3/);
    join(lobby, room, 'c');
    expect(lobby.start('host')).toBeNull();
    const drawAll = (turn: number) =>
      ['host', 'b', 'c'].map((p) => lobby.move(p, { turn, strokes: [{ c: 1, w: 0, p: [1, 1] }] }));
    expect(drawAll(1)).toEqual([null, null, null]);
    // The drawing to copy is only looked at, until it disappears.
    expect(drawAll(2)[0]).toMatch(/Look at the drawing first/);
    vi.advanceTimersByTime(10_000);
    expect(drawAll(2)).toEqual([null, null, null]);
    for (const p of ['host', 'b', 'c']) expect(lobby.move(p, { turn: 3, text: p })).toBeNull();
    // The time doesn't count.
    vi.advanceTimersByTime(60_000);
    lobby.move('host', { nav: 'skip' });
    expect(room.result).toEqual({ winners: [] });
    expect(room.awarded).toEqual({ host: 15, b: 15, c: 15 });
    // Too few for Macaron, but the two left can go back and pick another mode.
    lobby.leave('c');
    for (const p of ['host', 'b']) expect(lobby.rematch(p, true)).toBeNull();
    expect(room.status).toBe('lobby');
    expect(lobby.start('host')).toMatch(/at least 3/);
    lobby.setOptions('host', { mode: 'classic' });
    expect(lobby.start('host')).toBeNull();
  });

  it.each(['classic', 'guess'])('goes on when someone leaves during the final show (%s)', (mode) => {
    const { hooks, lobby } = setup();
    const room = created(lobby, 'drawpass');
    for (const p of ['b', 'c']) join(lobby, room, p);
    lobby.setOptions('host', { mode });
    lobby.start('host');
    const phase = () => (room.state as { phase: string }).phase;
    const dot = [{ c: 1, w: 0, p: [1, 1] }];
    if (mode === 'classic') {
      for (let turn = 0; turn < 3; turn++)
        for (const p of ['host', 'b', 'c']) lobby.move(p, turn === 1 ? { turn, strokes: dot } : { turn, text: p });
    } else {
      room.state = {
        ...(room.state as object),
        phase: 'reveal',
        at: 0,
        drawings: [{ author: 0, text: 'a', strokes: dot }],
      };
    }
    expect(phase()).toBe('reveal');
    lobby.leave('b');
    expect([room.status, phase()]).toEqual(['playing', 'reveal']);
    expect(room.view('c').gone).toEqual([expect.objectContaining({ id: 'b', name: 'b' })]);
    // The host away, or gone for good: someone else turns the pages.
    const next = mode === 'classic' ? { nav: 'next' } : { nav: 'next', at: 0 };
    expect(lobby.move('c', next)).toMatch(/Only the host/);
    lobby.disconnect('host', 's-host');
    expect(room.view('c').state).toMatchObject({ host: 2 });
    lobby.join('host', 's-host', 'host', null, room.code);
    expect(room.view('c').state).toMatchObject({ host: 0 });
    lobby.leave('host');
    expect(room.view('c').state).toMatchObject({ host: 2 });
    if (mode === 'classic') expect(lobby.move('c', next)).toBeNull();
    expect(room.status).toBe('playing');
    vi.advanceTimersByTime(4 * 60_000);
    expect(room.status).toBe('finished');
    expect(hooks.finished).toHaveBeenCalledOnce();
    expect(Object.keys(room.awarded!).sort()).toEqual(['b', 'c', 'host']);
  });
});

describe('game states', () => {
  // Saved as JSON across a restart: no Map, Set, Date or class instances.
  it.each(Object.keys(games))('%s survives a JSON round trip', (gameId) => {
    const game = getGame(gameId as GameId);
    const ids = Array.from({ length: game.maxPlayers }, (_, i) => `p${i}`);
    let state: unknown;
    try {
      state = game.setup(ids, defaultOptions(game.options));
    } catch {
      state = game.setup(ids.slice(0, game.minPlayers), defaultOptions(game.options));
    }
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('tournaments', () => {
  const tournament = (size = 6) => {
    const hooks = {
      changed: vi.fn(),
      finished: vi.fn(),
      closed: vi.fn(),
      reacted: vi.fn(),
      tournamentWon: vi.fn(),
      matchReady: vi.fn(),
    };
    const lobby = new Lobby(hooks);
    const res = lobby.create('p0', 's-p0', 'p0', null, 'tictactoe', undefined, null, { size });
    if (!res.ok) throw new Error(res.error);
    const hub = res.value;
    for (let i = 1; i < size; i++) expect(join(lobby, hub, `p${i}`).ok).toBe(true);
    return { hooks, lobby, hub };
  };
  /** Rooms of the matches waiting to be decided. */
  const open = (lobby: Lobby, hub: Room) => {
    const rooms = new Set<Room>();
    for (const e of hub.tournament!.entrants) {
      const r = lobby.roomOf(e.id);
      if (r?.match && !r.match.winner) rooms.add(r);
    }
    return [...rooms];
  };
  const arrive = (lobby: Lobby, room: Room) => {
    for (const p of [...room.players]) expect(join(lobby, room, p.id).ok).toBe(true);
    expect(room.status).toBe('playing');
  };
  const turnOf = (room: Room) => {
    const { players, turn } = room.state as TicTacToeState;
    return players[turn];
  };
  /** Plays a game of Tic-tac-toe: won by whoever starts, or a draw. */
  const playTicTacToe = (lobby: Lobby, room: Room, cells = [0, 3, 1, 4, 2]) => {
    for (const cell of cells) expect(lobby.move(turnOf(room), { cell })).toBeNull();
    expect(room.status).toBe('finished');
  };
  const DRAW = [0, 1, 2, 4, 3, 5, 7, 6, 8];

  it('needs a valid size and game, and starts when full, by the host', () => {
    const { lobby } = setup();
    expect(lobby.create('x', 's', 'X', null, 'tictactoe', undefined, null, { size: 5 }).ok).toBe(false);
    const res = lobby.create('p0', 's-p0', 'p0', null, 'tictactoe', undefined, null, { size: 6 });
    if (!res.ok) throw new Error(res.error);
    expect(lobby.setTournamentGame('p0', 'line4')).toBeNull();
    expect(res.value.gameId).toBe('line4');
    expect(lobby.setTournamentGame('p0', 'snake')).not.toBeNull();
    join(lobby, res.value, 'p1');
    expect(lobby.setTournamentGame('p1', 'tictactoe')).not.toBeNull();
    expect(lobby.start('p0')).toBe("The tournament isn't full yet");
    for (const p of ['p2', 'p3', 'p4', 'p5']) join(lobby, res.value, p);
    expect(join(lobby, res.value, 'p6').ok).toBe(false);
    expect(lobby.start('p1')).not.toBeNull();
    expect(lobby.start('p0')).toBeNull();
  });

  it.each([
    [6, 5, 25],
    [14, 13, 50],
  ])('plays a tournament of %i through to the winner', (size, matches, bonus) => {
    const { hooks, lobby, hub } = tournament(size);
    lobby.start('p0');
    let played = 0;
    while (!hub.tournament!.outcome) {
      const rooms = open(lobby, hub);
      expect(rooms.length).toBeGreaterThan(0);
      for (const room of rooms) arrive(lobby, room);
      // Long enough for the bonus.
      vi.advanceTimersByTime(60_000);
      for (const room of rooms) {
        playTicTacToe(lobby, room);
        played++;
      }
      vi.advanceTimersByTime(10_000);
    }
    const { winner } = hub.tournament!.outcome!;
    expect(played).toBe(matches);
    expect(hooks.finished).toHaveBeenCalledTimes(matches);
    expect(hub.tournament!.outcome).toEqual({ winner, bonus });
    expect(hooks.tournamentWon).toHaveBeenCalledExactlyOnceWith(hub, winner, winner, bonus);
    // Players can come back to see the bracket, others can't enter.
    expect(join(lobby, hub, 'p1').ok).toBe(true);
    expect(join(lobby, hub, 'stranger').ok).toBe(false);
    vi.advanceTimersByTime(31 * 60_000);
    expect(lobby.has(hub.code)).toBe(false);
  });

  it('gives no bonus for lightning games', () => {
    const { hooks, lobby, hub } = tournament();
    lobby.start('p0');
    while (!hub.tournament!.outcome) {
      for (const room of open(lobby, hub)) {
        arrive(lobby, room);
        playTicTacToe(lobby, room);
      }
      vi.advanceTimersByTime(10_000);
    }
    expect(hub.tournament!.outcome!.bonus).toBe(0);
    expect(hooks.tournamentWon).not.toHaveBeenCalled();
  });

  it('plays a draw again, then decides by lot', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    const [room] = open(lobby, hub);
    arrive(lobby, room);
    for (let i = 1; i <= 3; i++) {
      playTicTacToe(lobby, room, DRAW);
      expect(room.match!.draws).toBe(i);
      if (i < 3) {
        expect(room.match!.winner).toBeNull();
        vi.advanceTimersByTime(5_000);
        expect(room.status).toBe('playing');
      }
    }
    expect(room.match!.winner).not.toBeNull();
  });

  it('gives the match to who stays, or who shows up', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    const [left, absent] = open(lobby, hub);
    arrive(lobby, left);
    const [quitter, stays] = left.players.map((p) => p.id);
    lobby.leave(quitter);
    expect(left.match).toMatchObject({ winner: stays, forfeit: true });
    const [here] = absent.players.map((p) => p.id);
    join(lobby, absent, here);
    vi.advanceTimersByTime(3 * 60_000);
    expect(absent.match).toMatchObject({ winner: here, forfeit: true });
  });

  it('forfeits the next match of who gave up between two matches', () => {
    const { hooks, lobby, hub } = tournament();
    lobby.start('p0');
    const [first, second] = open(lobby, hub);
    arrive(lobby, first);
    playTicTacToe(lobby, first);
    const quitter = first.match!.winner!;
    lobby.leave(quitter);
    expect(lobby.atStake(quitter)).toBe(true);
    lobby.giveUp(quitter);
    expect(lobby.atStake(quitter)).toBe(false);
    hooks.matchReady.mockClear();
    arrive(lobby, second);
    playTicTacToe(lobby, second);
    vi.advanceTimersByTime(10_000);
    const match = hub.tournament!.bracket![1].find((m) => m.a === quitter || m.b === quitter)!;
    expect(match).toMatchObject({ winner: match.a === quitter ? match.b : match.a, forfeit: true });
    expect(hooks.matchReady).not.toHaveBeenCalledWith(quitter, expect.anything(), hub);
    expect(hub.tournament!.bracket![1].filter((m) => m !== match).every((m) => m.a && m.b && m.code)).toBe(true);
  });

  it('lets who leaves the bracket go to other games, and lose the next match', () => {
    const { lobby, hub, hooks } = tournament();
    const other = created(lobby);
    lobby.start('p0');
    const bye = hub.tournament!.entrants.find((p) => !lobby.roomOf(p.id))!.id;
    const [first] = open(lobby, hub);
    const playing = first.players[0].id;
    // Only from the bracket: other pages and rooms don't count.
    lobby.leave(bye, 'tab');
    lobby.leave(bye, 'tab', other.code);
    expect(lobby.atStake(bye)).toBe(true);
    hooks.changed.mockClear();
    expect(lobby.awayGame(bye)).toMatchObject({ code: hub.code, tournament: true });
    expect(lobby.withdraw(bye, hub.code)).toBeNull();
    expect(lobby.awayGame(bye)).toBeNull();
    expect(hooks.changed).toHaveBeenCalledWith(hub);
    expect(hub.view(bye).tournament!.quit).toEqual([bye]);
    expect(join(lobby, other, bye).ok).toBe(true);
    // With a match open, it's that one that is lost.
    lobby.withdraw(playing, hub.code);
    expect(first.match).toMatchObject({ winner: first.players[0].id, forfeit: true });
    for (const room of open(lobby, hub)) lobby.leave(room.players[0].id);
    vi.advanceTimersByTime(10_000);
    const match = hub.tournament!.bracket![1].find((m) => m.a === bye || m.b === bye)!;
    expect(match).toMatchObject({ forfeit: true });
    expect(match.winner).not.toBe(bye);
    expect(lobby.roomOf(bye)).toBe(other);
  });

  it('leads back to the bracket after a match, and pays nobody if both finalists leave', () => {
    const { lobby, hub, hooks } = tournament();
    lobby.start('p0');
    const playRound = () =>
      open(lobby, hub).map((room) => {
        arrive(lobby, room);
        expect(lobby.awayGame(room.players[0].id)).toBeNull();
        playTicTacToe(lobby, room);
        return room.match!.winner!;
      });
    playRound();
    vi.advanceTimersByTime(10_000);
    const winners = playRound();
    expect(winners).toHaveLength(2);
    expect(lobby.awayGame(winners[0])).toMatchObject({ code: hub.code, tournament: true });
    for (const w of winners) expect(lobby.withdraw(w, hub.code)).toBeNull();
    vi.advanceTimersByTime(10_000);
    expect(hub.tournament!.outcome).toMatchObject({ bonus: 0 });
    expect(hooks.tournamentWon).not.toHaveBeenCalled();
  });

  it('says that nobody left while the server is being updated', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    lobby.freeze();
    expect(lobby.withdraw('p0', hub.code)).not.toBeNull();
    expect(hub.tournament!.quit ?? []).toEqual([]);
  });

  it('gives up the match being played', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    const [room] = open(lobby, hub);
    arrive(lobby, room);
    const [quitter, stays] = room.players.map((p) => p.id);
    lobby.giveUp(quitter);
    expect(room.match).toMatchObject({ winner: stays, forfeit: true });
    expect(lobby.atStake(quitter)).toBe(false);
  });

  it('gives no bonus to who never had to play', () => {
    const { hooks, lobby, hub } = tournament();
    lobby.start('p0');
    while (!hub.tournament!.outcome) {
      for (const room of open(lobby, hub)) lobby.leave(room.players[0].id);
      vi.advanceTimersByTime(10_000);
    }
    expect(hub.tournament!.outcome!.bonus).toBe(0);
    expect(hooks.tournamentWon).not.toHaveBeenCalled();
  });

  it('takes the match from who stops moving', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    const [room] = open(lobby, hub);
    arrive(lobby, room);
    vi.advanceTimersByTime(4 * 60_000);
    lobby.move(turnOf(room), { cell: 0 });
    const idle = turnOf(room);
    vi.advanceTimersByTime(4 * 60_000);
    expect(room.match!.winner).toBeNull();
    vi.advanceTimersByTime(60_000);
    expect(room.match).toMatchObject({ winner: room.players.find((p) => p.id !== idle)!.id, forfeit: true });
  });

  it('ends a real-time match nobody plays', () => {
    const { lobby, hub } = tournament();
    lobby.setTournamentGame('p0', 'airhockey');
    lobby.start('p0');
    const [room] = open(lobby, hub);
    arrive(lobby, room);
    const active = room.players[0].id;
    vi.advanceTimersByTime(1_000);
    expect(lobby.move(active, { x: 0.5, y: 0.8 })).toBeNull();
    vi.advanceTimersByTime(3 * 60_000);
    expect(room.status).toBe('playing');
    vi.advanceTimersByTime(8 * 60_000);
    expect(room.match!.winner).toBe(active);
  });

  it('is left only on purpose while a match is to be decided', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    const [room] = open(lobby, hub);
    const [a, b] = room.players.map((p) => p.id);
    lobby.join(a, 's-a', a, null, room.code, 'tab');
    lobby.leave(a, 'tab');
    expect(room.match!.winner).toBeNull();
    lobby.leave(a, 'tab', room.code);
    expect(room.match!.winner).toBe(b);
  });

  it('starts a match when the second player reconnects from another page', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    const [room] = open(lobby, hub);
    const [a, b] = room.players.map((p) => p.id);
    lobby.join(a, 's-a', a, null, room.code, 'tab');
    lobby.disconnect(a, 's-a');
    join(lobby, room, b);
    expect(room.status).toBe('lobby');
    lobby.connect(a, 's-a2', 'tab');
    expect(room.status).toBe('playing');
  });

  it('remembers after a restart who had already moved', () => {
    const { lobby, hub } = tournament();
    lobby.setTournamentGame('p0', 'airhockey');
    lobby.start('p0');
    const [room] = open(lobby, hub);
    arrive(lobby, room);
    const active = room.players[0].id;
    lobby.move(active, { x: 0.5, y: 0.8 });
    const saved = throughJson(lobby.freeze());
    const next = setup().lobby;
    for (const s of saved) next.restore(s);
    const back = next.roomOf(active)!;
    for (const p of [...back.players]) join(next, back, p.id);
    expect([...back.lastMoves.keys()]).toEqual([active]);
    vi.advanceTimersByTime(6 * 60_000);
    expect(back.match!.winner).toBe(active);
  });

  it('keeps who is still in it out of other games', () => {
    const { lobby, hub } = tournament();
    const other = created(lobby);
    lobby.start('p0');
    const [room] = open(lobby, hub);
    const [out, still] = room.players.map((p) => p.id);
    lobby.leave(out);
    expect(join(lobby, other, still)).toEqual({ ok: false, error: "You're still in a tournament" });
    expect(lobby.create(still, 's', still, null, 'tictactoe').ok).toBe(false);
    expect(join(lobby, other, out).ok).toBe(true);
  });

  it.each(['tictactoe', 'line4', 'rps'])('goes on after a restart between two rounds of %s', (game) => {
    const { lobby, hub } = tournament();
    lobby.setTournamentGame('p0', game);
    lobby.start('p0');
    for (const room of open(lobby, hub)) lobby.leave(room.players[0].id);
    const saved = throughJson(lobby.freeze());
    const next = setup().lobby;
    for (const s of saved) next.restore(s);
    vi.advanceTimersByTime(30_000);
    expect(hub.tournament!.entrants.filter((p) => next.roomOf(p.id)?.match?.round === 1)).toHaveLength(4);
  });

  it('goes on after a restart', () => {
    const { lobby, hub } = tournament();
    lobby.start('p0');
    const [room] = open(lobby, hub);
    arrive(lobby, room);
    const saved = throughJson(lobby.freeze());
    const next = setup().lobby;
    for (const s of saved) expect(next.restore(s)).toBe(true);
    const back = next.roomOf(room.players[0].id)!;
    expect(back.code).toBe(room.code);
    for (const p of back.players) join(next, back, p.id);
    playTicTacToe(next, back);
    vi.advanceTimersByTime(30_000);
    expect(next.roomOf(back.match!.winner!)!.match!.round).toBe(1);
  });
});

describe('a game whose rules fail', () => {
  const broken = () => {
    throw new Error('broken rules');
  };
  /** A started game, with rules of its own. */
  const failing = (lobby: Lobby, rules: object, gameId = 'tictactoe') => {
    const room = created(lobby, gameId);
    join(lobby, room, 'b');
    lobby.start('host');
    return withRules(room, rules);
  };
  const withRules = (room: Room, rules: object) => {
    Object.defineProperty(room, 'game', { value: { ...room.game, ...rules }, configurable: true });
    return room;
  };
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => void vi.mocked(console.error).mockRestore());

  it.each(['checkMove', 'applyMove'])('refuses a move that breaks %s, and goes on', (rule) => {
    const { lobby } = setup();
    const room = failing(lobby, { [rule]: broken });
    const { players, turn } = room.state as TicTacToeState;
    const before = room.state;
    expect(lobby.move(players[turn], { cell: 0 })).toBe('Invalid move');
    expect([room.status, room.state]).toEqual(['playing', before]);
    expect(console.error).toHaveBeenCalledOnce();
  });

  it.each(['result', 'expire'])('goes back to the lobby, without points, if %s fails', (rule) => {
    const { hooks, lobby } = setup();
    const room = failing(lobby, { deadline: () => Date.now() + 1_000, expire: (s: unknown) => s, [rule]: broken });
    const { players, turn } = room.state as TicTacToeState;
    const other = lobby.create('x', 's-x', 'X', null, 'tictactoe');
    lobby.move(players[turn], { cell: 0 });
    vi.advanceTimersByTime(2_000);
    expect([room.status, room.state]).toEqual(['lobby', null]);
    expect(hooks.finished).not.toHaveBeenCalled();
    // The others don't notice, and here they can play again.
    expect(other.ok && lobby.has(other.value.code)).toBe(true);
    delete (room as { game?: unknown }).game;
    expect(lobby.start('host')).toBeNull();
  });

  it('ends the game if it can not be shown, e.g. to who comes back', () => {
    const { hooks, lobby } = setup();
    const room = failing(lobby, { playerView: broken });
    hooks.changed.mockImplementation((r: Room) => void r.view('b'));
    expect(join(lobby, room, 'b').ok).toBe(true);
    expect(room.status).toBe('lobby');
    expect(() => room.view('b')).not.toThrow();
  });

  it('lets players leave', () => {
    const { lobby } = setup();
    const room = failing(lobby, { isOut: broken, participants: broken });
    lobby.leave('b');
    expect([room.status, room.players.length]).toEqual(['lobby', 1]);
  });

  it('saves no points for a result that can not be shown', () => {
    const { hooks, lobby } = setup();
    const room = failing(lobby, {
      playerView: (s: TicTacToeState) => (room.result ? broken() : s),
      result: () => ({ winners: ['b'] }),
    });
    const { players, turn } = room.state as TicTacToeState;
    lobby.move(players[turn], { cell: 0 });
    expect(room.status).toBe('lobby');
    expect(hooks.finished).not.toHaveBeenCalled();
  });

  it('logs only the first bad moves of a room', () => {
    const { lobby } = setup();
    const room = failing(lobby, { checkMove: broken, isOut: broken });
    for (let i = 0; i < 50; i++) lobby.move('host', { cell: 0 });
    expect(console.error).toHaveBeenCalledTimes(10);
    // The other errors are never left out.
    lobby.leave(room.players[1].id);
    expect(vi.mocked(console.error).mock.calls.length).toBeGreaterThan(10);
  });

  it.each(['result', 'setup'])('decides a tournament match by lot if %s fails, so the others go on', (rule) => {
    const { lobby } = setup();
    const res = lobby.create('p0', 's-p0', 'p0', null, 'tictactoe', undefined, null, { size: 6 });
    if (!res.ok) throw new Error(res.error);
    for (let i = 1; i < 6; i++) join(lobby, res.value, `p${i}`);
    lobby.start('p0');
    const room = res.value.tournament!.entrants.map((p) => lobby.roomOf(p.id)).find((r) => r)!;
    if (rule === 'setup') withRules(room, { setup: broken });
    for (const p of [...room.players]) join(lobby, room, p.id);
    if (rule === 'result') {
      withRules(room, { result: broken });
      const { players, turn } = room.state as TicTacToeState;
      lobby.move(players[turn], { cell: 0 });
    }
    const winner = room.match!.winner;
    expect(room.match).toMatchObject({ winner: expect.any(String), forfeit: false });
    // The winner has a place in the next round.
    expect(res.value.tournament!.bracket![1].some((m) => m.a === winner || m.b === winner)).toBe(true);
  });
});

describe('sketch & guess', () => {
  const start = () => {
    const hooks = { changed: vi.fn(), streamed: vi.fn(), finished: vi.fn(), closed: vi.fn(), reacted: vi.fn() };
    const lobby = new Lobby(hooks);
    const room = created(lobby, 'drawpass');
    join(lobby, room, 'b');
    lobby.setOptions('host', { mode: 'guess', rounds: '2', words: 'gnomo, zattera' });
    return { hooks, lobby, room };
  };

  it("shows the host's words to the host only", () => {
    const { room } = start();
    expect(room.view('host').options.words).toBe('gnomo, zattera');
    for (const viewer of ['b', null]) expect(room.view(viewer).options.words).toBe('2');
  });

  it("doesn't pass the host's words on to the next host", () => {
    const { lobby, room } = start();
    expect(lobby.setHost('host', 'b')).toBeNull();
    expect(room.view('b').options).toMatchObject({ mode: 'guess', rounds: '2', words: '' });

    lobby.setOptions('b', { ...room.options, words: 'sasso' });
    lobby.leave('b');
    expect(room.hostId).toBe('host');
    expect(room.view('host').options).toMatchObject({ mode: 'guess', words: '' });
  });

  it('sends the drawing a change at a time, and the room for the rest', () => {
    const { hooks, lobby, room } = start();
    lobby.start('host');
    expect(lobby.move('host', { turn: 0, pick: 0 })).toBeNull();
    const { rev } = room.state as { rev: number };
    hooks.changed.mockClear();
    const change = { keep: 0, more: [], add: [{ c: 1, w: 0, p: [1, 1] }] };
    expect(lobby.move('host', { turn: 0, rev, ...change })).toBeNull();
    expect(hooks.streamed).toHaveBeenCalledExactlyOnceWith(room, { ...change, rev: rev + 1 });
    // Late: nobody hears of it.
    expect(lobby.move('host', { turn: 0, rev, ...change })).toBeNull();
    expect(hooks.streamed).toHaveBeenCalledTimes(1);
    expect(hooks.changed).not.toHaveBeenCalled();
    expect(lobby.move('b', { turn: 0, guess: 'boh' })).toBeNull();
    expect(hooks.changed).toHaveBeenCalledTimes(1);
    expect(room.view('b').state).toMatchObject({ strokes: change.add, rev: rev + 1, word: null });
  });

  it('gives the points of a win to the first of the ranking', () => {
    const { hooks, lobby, room } = start();
    lobby.start('host');
    for (let turn = 0; turn < 4; turn++) {
      const drawer = turn % 2 ? 'b' : 'host';
      lobby.move(drawer, { turn, pick: 0 });
      // The host is slower.
      vi.advanceTimersByTime(turn % 2 ? 30_000 : 1_000);
      const { word } = room.state as { word: string };
      expect(lobby.move(turn % 2 ? 'host' : 'b', { turn, guess: word })).toBeNull();
      vi.advanceTimersByTime(7_000);
    }
    expect(room.result).toEqual({ winners: ['b'] });
    const awards = hooks.finished.mock.calls[0][1] as { playerId: string; outcome: string }[];
    expect(Object.fromEntries(awards.map((a) => [a.playerId, a.outcome]))).toEqual({ host: 'loss', b: 'win' });
  });
});
