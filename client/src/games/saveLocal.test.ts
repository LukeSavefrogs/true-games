import { expect, it, vi } from 'vitest';

/** A sessionStorage made of a Map, enough for the module. */
function fakeStorage(entries: Record<string, string>) {
  const data = new Map(Object.entries(entries));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

it('keeps after a reload only the saves of the game page shown', async () => {
  const storage = fakeStorage({
    'veroplay:play:test:farkle/cpu/game/state': '{}',
    'veroplay:play:test:farkle/cpu/playing': 'true',
    'veroplay:play:test:tictactoe/cpu/state': '{}',
    'veroplay:play:test:tmp:1:game/state': '{}',
    'veroplay:play:0.0.1:farkle/cpu/playing': 'true',
    'veroplay:other': 'x',
  });
  vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('location', { pathname: '/game/farkle/cpu' });
  vi.resetModules();
  await import('./saveLocal');
  expect([...storage.data.keys()].sort()).toEqual([
    'veroplay:other',
    'veroplay:play:test:farkle/cpu/game/state',
    'veroplay:play:test:farkle/cpu/playing',
  ]);
  vi.unstubAllGlobals();
});

it('drops every save when the page is not a game', async () => {
  const storage = fakeStorage({ 'veroplay:play:test:farkle/cpu/playing': 'true' });
  vi.stubGlobal('sessionStorage', storage);
  vi.stubGlobal('location', { pathname: '/games' });
  vi.resetModules();
  await import('./saveLocal');
  expect(storage.data.size).toBe(0);
  vi.unstubAllGlobals();
});
