/**
 * Milliseconds from a build-time variable (VITE_…), or undefined when it is
 * missing or not a number ≥ 0: `Number('')` would give 0, `Number('abc')` NaN.
 */
export function msFromEnv(value: string | undefined): number | undefined {
  const ms = Number(value);
  return value?.trim() && Number.isFinite(ms) && ms >= 0 ? ms : undefined;
}
