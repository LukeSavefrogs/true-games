import { afterEach, describe, expect, it, vi } from 'vitest';
import { withRetry } from './retry';

describe('withRetry', () => {
  afterEach(() => vi.useRealTimers());

  it('returns the first success, waiting between failures', async () => {
    vi.useFakeTimers();
    const run = vi.fn().mockRejectedValueOnce(new Error('asleep')).mockResolvedValueOnce('ok');
    const result = withRetry(run, [100, 200]);
    await vi.advanceTimersByTimeAsync(99);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe('ok');
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('throws the last error when every attempt fails', async () => {
    vi.useFakeTimers();
    let n = 0;
    const run = vi.fn(async () => {
      throw new Error(`fail ${++n}`);
    });
    const result = withRetry(run, [10, 10]);
    const check = expect(result).rejects.toThrow('fail 3');
    await vi.advanceTimersByTimeAsync(20);
    await check;
    expect(run).toHaveBeenCalledTimes(3);
  });
});
