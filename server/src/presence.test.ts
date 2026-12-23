import { describe, expect, it, vi } from 'vitest';
import { Presence } from './presence';

describe('presence', () => {
  it('reports online, in a game and offline, only on changes', () => {
    const playing = new Set<string>();
    const changed = vi.fn();
    const presence = new Presence((id) => playing.has(id), changed);

    expect(presence.status('a')).toBe('offline');
    presence.connect('a', 's1');
    presence.connect('a', 's2');
    expect(changed.mock.calls).toEqual([['a', 'online']]);

    playing.add('a');
    presence.refresh('a');
    presence.refresh('a');
    expect(presence.status('a')).toBe('playing');
    expect(changed).toHaveBeenLastCalledWith('a', 'playing');

    // Still connected from another tab.
    presence.disconnect('a', 's1');
    expect(presence.status('a')).toBe('playing');
    presence.disconnect('a', 's2');
    expect(presence.status('a')).toBe('offline');
    expect(changed.mock.calls).toEqual([
      ['a', 'online'],
      ['a', 'playing'],
      ['a', 'offline'],
    ]);
  });
});

describe('presence of games on the device', () => {
  it('is in a game while a tab plays one, until it stops or closes', () => {
    const changed = vi.fn();
    const presence = new Presence(() => false, changed);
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
      ['a', 'online'],
      ['a', 'playingLocal'],
      ['a', 'online'],
      ['a', 'playingLocal'],
      ['a', 'online'],
    ]);
  });

  it("ignores sockets that aren't the player's", () => {
    const presence = new Presence(() => false, vi.fn());
    presence.connect('a', 's1');
    presence.setLocal('a', 'other', true);
    expect(presence.status('a')).toBe('online');
  });

  it('shows an online room over a game on the device', () => {
    const playing = new Set<string>();
    const presence = new Presence((id) => playing.has(id), vi.fn());
    presence.connect('a', 's1');
    presence.setLocal('a', 's1', true);
    playing.add('a');
    presence.refresh('a');
    expect(presence.status('a')).toBe('playing');
  });
});

describe('presence list', () => {
  it('lists the players online with their status', () => {
    const presence = new Presence(
      (id) => id === 'b',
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
    const presence = new Presence((id) => playing.has(id), changed);
    presence.connect('a', 's1');
    presence.setUnavailable('a', true);
    playing.add('a');
    presence.refresh('a');
    presence.setLocal('a', 's1', true);
    expect(presence.status('a')).toBe('unavailable');
    expect(presence.list()).toEqual([{ id: 'a', status: 'playing' }]);

    presence.setUnavailable('a', false);
    expect(changed.mock.calls).toEqual([
      ['a', 'online'],
      ['a', 'unavailable'],
      ['a', 'playing'],
    ]);
  });

  it('ends when the last tab closes', () => {
    const presence = new Presence(() => false, vi.fn());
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
    const presence = new Presence(() => false, changed);
    presence.connect('a', 's1', true);
    expect(changed.mock.calls).toEqual([['a', 'unavailable']]);
  });

  it('is not turned on again by a tab that missed the change', () => {
    const presence = new Presence(() => false, vi.fn());
    presence.connect('a', 's1');
    presence.connect('a', 's2', true);
    expect(presence.isUnavailable('a')).toBe(false);
  });

  it('is ignored for players not connected', () => {
    const presence = new Presence(() => false, vi.fn());
    presence.setUnavailable('a', true);
    expect(presence.status('a')).toBe('offline');
  });
});
