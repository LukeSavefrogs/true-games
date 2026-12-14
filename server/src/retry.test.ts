import { afterEach, describe, expect, it, vi } from 'vitest';
import { delaysFromEnv, withRetry } from './retry';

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

describe('delaysFromEnv', () => {
  const read = (value?: string) => delaysFromEnv('DELAYS', [1, 2], { DELAYS: value });

  it('reads a comma-separated list, with the default when unset or empty', () => {
    expect(read('300, 1000,2000')).toEqual([300, 1000, 2000]);
    expect(read(undefined)).toEqual([1, 2]);
    expect(read(' ')).toEqual([1, 2]);
  });

  it('turns the retries off with 0', () => {
    expect(read('0')).toEqual([]);
  });

  it('refuses values that are not milliseconds', () => {
    expect(() => read('1s,2')).toThrow('Invalid DELAYS');
    expect(() => read('-5')).toThrow('Invalid DELAYS');
    expect(() => read('1,,2')).toThrow('Invalid DELAYS');
  });
});
