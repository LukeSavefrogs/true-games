import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Presence } from './presence';

describe('presence', () => {
  it('reports online, in a game and offline, only on changes', () => {
    const playing = new Set<string>();
    const changed = vi.fn();
    const presence = new Presence((id) => (playing.has(id) ? 'chess' : null), changed);

    expect(presence.status('a')).toBe('offline');
    presence.connect('a', 's1');
    presence.connect('a', 's2');
    expect(changed.mock.calls).toEqual([['a', 'online', null]]);

    playing.add('a');
    presence.refresh('a');
    presence.refresh('a');
    expect(presence.status('a')).toBe('playing');
    expect(changed).toHaveBeenLastCalledWith('a', 'playing', 'chess');

    // Still connected from another tab.
    presence.disconnect('a', 's1');
    expect(presence.status('a')).toBe('playing');
    presence.disconnect('a', 's2');
    expect(presence.status('a')).toBe('offline');
    expect(changed.mock.calls).toEqual([
      ['a', 'online', null],
      ['a', 'playing', 'chess'],
      ['a', 'offline', null],
    ]);
  });
});

describe('presence of games on the device', () => {
  it('is in a game while a tab plays one, until it stops or closes', () => {
    const changed = vi.fn();
    const presence = new Presence(() => null, changed);
    presence.connect('a', 's1');
    presence.connect('a', 's2');

    presence.setLocal('a', 's1', true);
    expect(presence.status('a')).toBe('playingLocal');
    // Another tab of the same player doesn't change it.
    presence.setLocal('a', 's2', false);
    expect(presence.status('a')).toBe('playingLocal');
    presence.setLocal('a', 's1', false);
    expect(presence.status('a')).toBe('online');

    presence.setLocal('a', 's2', true);
    presence.disconnect('a', 's2');
    expect(presence.status('a')).toBe('online');
    expect(changed.mock.calls).toEqual([
      ['a', 'online', null],
      ['a', 'playingLocal', null],
      ['a', 'online', null],
      ['a', 'playingLocal', null],
      ['a', 'online', null],
    ]);
  });

  it("ignores sockets that aren't the player's", () => {
    const presence = new Presence(() => null, vi.fn());
    presence.connect('a', 's1');
    presence.setLocal('a', 'other', true);
    expect(presence.status('a')).toBe('online');
  });

  it('shows an online room over a game on the device', () => {
    const playing = new Set<string>();
    const presence = new Presence((id) => (playing.has(id) ? 'chess' : null), vi.fn());
    presence.connect('a', 's1');
    presence.setLocal('a', 's1', true);
    playing.add('a');
    presence.refresh('a');
    expect(presence.status('a')).toBe('playing');
  });
});

describe('the game friends see', () => {
  it('follows the room, also when its game changes', () => {
    let game: 'chess' | 'scopa' | null = null;
    const changed = vi.fn();
    const presence = new Presence(() => game, changed);
    presence.connect('a', 's1');
    for (const next of ['chess', 'scopa', 'scopa', null] as const) {
      game = next;
      presence.refresh('a');
      expect(presence.gameId('a')).toBe(next);
    }
    expect(changed.mock.calls).toEqual([
      ['a', 'online', null],
      ['a', 'playing', 'chess'],
      ['a', 'playing', 'scopa'],
      ['a', 'online', null],
    ]);
  });

  it('is the one on the device, until it stops', () => {
    const presence = new Presence(() => null, vi.fn());
    presence.connect('a', 's1');
    presence.connect('a', 's2');
    presence.setLocal('a', 's1', true);
    expect(presence.status('a')).toBe('playingLocal');
    expect(presence.gameId('a')).toBe(null);
    presence.setLocal('a', 's2', true, 'snake');
    expect(presence.gameId('a')).toBe('snake');
    presence.setLocal('a', 's2', false);
    presence.setLocal('a', 's1', false);
    expect(presence.gameId('a')).toBe(null);
  });

  it('is hidden while unavailable', () => {
    const changed = vi.fn();
    const presence = new Presence(() => null, changed);
    presence.connect('a', 's1');
    presence.setUnavailable('a', true);
    presence.setLocal('a', 's1', true, 'snake');
    expect(presence.gameId('a')).toBe(null);
    expect(changed).toHaveBeenLastCalledWith('a', 'unavailable', null);
    presence.setUnavailable('a', false);
    expect(changed).toHaveBeenLastCalledWith('a', 'playingLocal', 'snake');
  });
});

describe('in the background', () => {
  const AWAY = 1000;
  const OFFLINE = 5000;
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const open = (playing: () => 'chess' | null = () => null) => {
    const changed = vi.fn();
    const presence = new Presence(playing, changed, 0, AWAY, OFFLINE);
    presence.connect('a', 's1');
    return { presence, changed };
  };

  it('shows as away, then offline, and online again when back', () => {
    const { presence, changed } = open();
    presence.setHidden('a', 's1', true);
    vi.advanceTimersByTime(AWAY - 1);
    // Told twice: the time still counts from the first.
    presence.setHidden('a', 's1', true);
    expect(presence.status('a')).toBe('online');
    vi.advanceTimersByTime(1);
    expect(presence.status('a')).toBe('away');
    vi.advanceTimersByTime(OFFLINE - AWAY - 1);
    expect(presence.status('a')).toBe('away');
    vi.advanceTimersByTime(1);
    expect(presence.status('a')).toBe('offline');
    expect(presence.list()).toEqual([]);
    presence.setHidden('a', 's1', false);
    expect(changed.mock.calls).toEqual([
      ['a', 'online', null],
      ['a', 'away', null],
      ['a', 'offline', null],
      ['a', 'online', null],
    ]);
  });

  it('stays online when back in time', () => {
    const { presence } = open();
    presence.setHidden('a', 's1', true);
    vi.advanceTimersByTime(AWAY - 1);
    presence.setHidden('a', 's1', false);
    vi.advanceTimersByTime(OFFLINE * 2);
    expect(presence.status('a')).toBe('online');
  });

  it('follows the tab seen last', () => {
    const { presence } = open();
    presence.connect('a', 's2');
    presence.setHidden('a', 's1', true);
    vi.advanceTimersByTime(OFFLINE);
    expect(presence.status('a')).toBe('online');
    presence.setHidden('a', 's2', true);
    vi.advanceTimersByTime(AWAY);
    expect(presence.status('a')).toBe('away');
    presence.disconnect('a', 's2');
    expect(presence.status('a')).toBe('offline');
  });

  it('stays in a game in an online room, until it ends', () => {
    let game: 'chess' | null = 'chess';
    const { presence } = open(() => game);
    presence.setHidden('a', 's1', true);
    vi.advanceTimersByTime(AWAY);
    expect(presence.status('a')).toBe('playing');
    game = null;
    presence.refresh('a');
    expect(presence.status('a')).toBe('away');
  });

  it('counts the time before a new connection, without showing online', () => {
    const { presence, changed } = open();
    presence.disconnect('a', 's1');
    changed.mockClear();
    presence.connect('a', 's2', false, 's2', OFFLINE - 1);
    expect(changed.mock.calls).toEqual([['a', 'away', null]]);
    vi.advanceTimersByTime(1);
    expect(presence.status('a')).toBe('offline');
    changed.mockClear();
    presence.connect('b', 's3', false, 's3', OFFLINE);
    expect(presence.status('b')).toBe('offline');
    expect(changed).not.toHaveBeenCalled();
  });
});

describe('presence list', () => {
  it('lists the players online with their status', () => {
    const presence = new Presence(
      (id) => (id === 'b' ? 'chess' : null),
      () => {},
    );
    presence.connect('a', 's1');
    presence.connect('b', 's2');
    presence.connect('c', 's3');
    presence.setLocal('c', 's3', true);
    presence.disconnect('a', 's1');
    expect(presence.list()).toEqual([
      { id: 'b', status: 'playing' },
      { id: 'c', status: 'playingLocal' },
    ]);
  });
});

describe('unavailable', () => {
  it('hides what the player does from friends, not from the counts', () => {
    const playing = new Set<string>();
    const changed = vi.fn();
    const presence = new Presence((id) => (playing.has(id) ? 'chess' : null), changed);
    presence.connect('a', 's1');
    presence.setUnavailable('a', true);
    playing.add('a');
    presence.refresh('a');
    presence.setLocal('a', 's1', true);
    expect(presence.status('a')).toBe('unavailable');
    expect(presence.list()).toEqual([{ id: 'a', status: 'playing' }]);

    presence.setUnavailable('a', false);
    expect(changed.mock.calls).toEqual([
      ['a', 'online', null],
      ['a', 'unavailable', null],
      ['a', 'playing', 'chess'],
    ]);
  });

  it('ends when the last tab closes', () => {
    const presence = new Presence(() => null, vi.fn());
    presence.connect('a', 's1');
    presence.connect('a', 's2');
    presence.setUnavailable('a', true);
    presence.disconnect('a', 's1');
    expect(presence.status('a')).toBe('unavailable');
    presence.disconnect('a', 's2');
    expect(presence.status('a')).toBe('offline');
    presence.connect('a', 's3');
    expect(presence.status('a')).toBe('online');
  });

  it('comes back with a tab that lost the connection, never shown as online', () => {
    const changed = vi.fn();
    const presence = new Presence(() => null, changed);
    presence.connect('a', 's1', true);
    expect(changed.mock.calls).toEqual([['a', 'unavailable', null]]);
  });

  it('is not turned on again by a tab that missed the change', () => {
    const presence = new Presence(() => null, vi.fn());
    presence.connect('a', 's1');
    presence.connect('a', 's2', true);
    expect(presence.isUnavailable('a')).toBe(false);
  });

  describe('when the connection is lost', () => {
    const HOLD = 1000;
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    const lose = () => {
      const presence = new Presence(() => null, vi.fn(), HOLD);
      presence.connect('a', 's1', false, 'phone');
      presence.setUnavailable('a', true);
      presence.disconnect('a', 's1', true);
      return presence;
    };

    it('stays on for a while, then ends', () => {
      const presence = lose();
      expect(presence.list()).toEqual([]);
      vi.advanceTimersByTime(HOLD - 1);
      expect(presence.status('a')).toBe('unavailable');
      vi.advanceTimersByTime(1);
      expect(presence.status('a')).toBe('offline');
    });

    it('stays on when the tab comes back, and ends when it closes', () => {
      const presence = lose();
      presence.connect('a', 's2', true, 'phone');
      vi.advanceTimersByTime(HOLD * 2);
      expect(presence.status('a')).toBe('unavailable');
      presence.disconnect('a', 's2', false);
      expect(presence.status('a')).toBe('offline');
    });

    it('stays on when another device opens and closes the site', () => {
      const presence = lose();
      presence.connect('a', 's2', false, 'pc');
      expect(presence.status('a')).toBe('unavailable');
      presence.disconnect('a', 's2', false);
      expect(presence.status('a')).toBe('unavailable');
    });

    it.each([
      ['after', [true, false]],
      ['before', [false, true]],
    ])('ends when the tab closes %s its old connection times out', (_, order) => {
      const presence = new Presence(() => null, vi.fn(), HOLD);
      presence.connect('a', 's1', false, 'phone');
      presence.setUnavailable('a', true);
      presence.connect('a', 's2', true, 'phone');
      for (const old of order) presence.disconnect('a', old ? 's1' : 's2', old);
      expect(presence.status('a')).toBe('offline');
    });

    it('is not turned on again by a tab that comes back after it was turned off', () => {
      const presence = lose();
      presence.connect('a', 's2', false, 'pc');
      presence.setUnavailable('a', false);
      presence.disconnect('a', 's2', false);
      vi.advanceTimersByTime(HOLD * 2);
      presence.connect('a', 's3', true, 'phone');
      expect(presence.status('a')).toBe('online');
    });
  });

  it('is ignored for players not connected', () => {
    const presence = new Presence(() => null, vi.fn());
    presence.setUnavailable('a', true);
    expect(presence.status('a')).toBe('offline');
  });
});
