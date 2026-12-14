const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs `run`, trying again after each of `delays` (ms) if it throws: a
 * database that was asleep (free plans) often fails the first query after
 * waking. Throws the last error once the delays are used up.
 */
export async function withRetry<T>(run: () => Promise<T>, delays: readonly number[]): Promise<T> {
  for (const delay of delays) {
    try {
      return await run();
    } catch {
      await sleep(delay);
    }
  }
  return run();
}
