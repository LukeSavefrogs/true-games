/** The number in `value` if it is ≥ 0, otherwise undefined (also for '' and blanks, which `Number` reads as 0). */
export function parseNonNegative(value: string | undefined): number | undefined {
  const n = Number(value);
  return value?.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
}
