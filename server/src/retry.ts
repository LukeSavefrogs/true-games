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

/**
 * Delays (ms) from an environment variable: a comma-separated list such as
 * `300,1000,2000`, `0` for no retries, or unset/empty for `fallback`.
 */
export function delaysFromEnv(name: string, fallback: readonly number[], env = process.env): readonly number[] {
  const value = env[name]?.trim();
  if (!value) return fallback;
  const parts = value.split(',').map((d) => d.trim());
  const delays = parts.map(Number);
  if (!parts.every((d, i) => d !== '' && Number.isInteger(delays[i]) && delays[i] >= 0)) {
    throw new Error(`Invalid ${name}: "${value}" (milliseconds separated by commas, e.g. 300,1000,2000)`);
  }
  return value === '0' ? [] : delays;
}

/** Waits (ms) between the attempts of a query when the database fails (e.g. finding the player). */
export const DB_RETRIES = delaysFromEnv('DB_RETRY_DELAYS', [300, 1000, 2000]);
