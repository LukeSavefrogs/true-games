import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const audio = vi.hoisted(() => ({ on: false, loaded: [] as string[], listeners: [] as (() => void)[] }));
vi.mock('./engine', () => ({
  running: () => (audio.on ? { ctx: {} } : null),
  onAudioState: (listener: () => void) => audio.listeners.push(listener),
  loadBuffer: async (_ctx: unknown, url: string) => {
    audio.loaded.push(url);
    return {};
  },
}));
// All the games: slow to load, and not needed here.
vi.mock('@veroplay/shared', () => ({ randomItem: (list: unknown[]) => list[0] }));

const unlock = () => {
  audio.on = true;
  for (const listener of audio.listeners) listener();
};
const loaded = (file: string) => audio.loaded.filter((url) => url.includes(file)).length;

describe('loadSounds', () => {
  // The first load is slow on a busy computer: not counted in the first test.
  beforeAll(async () => void (await import('./sfx')), 60_000);
  beforeEach(() => {
    vi.resetModules();
    Object.assign(audio, { on: false, loaded: [], listeners: [] });
  });

  it('leaves the theme sounds out of the first download', async () => {
    await import('./sfx');
    unlock();
    expect(loaded('hammer')).toBe(1);
    expect(loaded('arcade-')).toBe(0);
  });

  it('downloads only the sounds asked for, once', async () => {
    const { loadSounds } = await import('./sfx');
    unlock();
    loadSounds(['arcadeTrade', 'hammer']);
    loadSounds(['arcadeTrade']);
    expect(loaded('arcade-trade')).toBe(1);
    expect(loaded('arcade-bankrupt')).toBe(0);
    expect(loaded('hammer')).toBe(1);
  });

  it('waits for the audio to be unlocked', async () => {
    const { loadSounds } = await import('./sfx');
    loadSounds(['arcadeTrade']);
    expect(audio.loaded).toEqual([]);
    unlock();
    expect(loaded('arcade-trade')).toBe(1);
  });
});
