/**
 * A number ≥ 0 from a build-time variable (VITE_…), or undefined when it is
 * missing or invalid: `Number('')` would give 0, `Number('abc')` NaN.
 */
export function numberFromEnv(value: string | undefined): number | undefined {
  const n = Number(value);
  return value?.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
}
