import { expect, it, vi } from 'vitest';

vi.stubGlobal('__APP_VERSION__', 'test');
vi.mock('../net/localPlay', () => ({ useGameOver: () => false, useIsTableHere: () => false }));

const { stepClock } = await import('./matchClock');

const playing = { table: true, over: false, paused: false };
const fresh = { ms: 0, over: false, seen: false };

it('counts while the game is on, and stands still while paused', () => {
  const a = stepClock(fresh, playing, 200);
  expect(a.ms).toBe(200);
  expect(stepClock(a, { ...playing, paused: true }, 200).ms).toBe(200);
});

it('does not count the time the page was asleep', () => {
  expect(stepClock(fresh, playing, 3_600_000).ms).toBe(1000);
});

it('stops at the end, and starts again with a rematch', () => {
  const over = stepClock({ ms: 5000, over: false, seen: true }, { ...playing, over: true }, 200);
  expect(over.ms).toBe(5000);
  expect(stepClock(over, { ...playing, over: true }, 200).ms).toBe(5000);
  expect(stepClock(over, playing, 200).ms).toBe(0);
});

it('goes on after a reload, and starts again from the setup', () => {
  const reloaded = { ms: 7000, over: false, seen: false };
  const loading = stepClock(reloaded, { ...playing, table: false }, 200);
  expect(loading.ms).toBe(7000);
  const back = stepClock(loading, playing, 200);
  expect(back.ms).toBe(7200);
  expect(stepClock(back, { ...playing, table: false }, 200).ms).toBe(0);
});
