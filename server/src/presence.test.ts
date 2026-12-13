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
    expect(changed.mock.calls).toEqual([['a', 'online'], ['a', 'playing'], ['a', 'offline']]);
  });
});
