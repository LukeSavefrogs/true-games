/**
 * Environment the server runs in: `production` (default) or `preview`.
 *
 * Set with ENVIRONMENT. Render pull request previews are always `preview`,
 * even if they inherit ENVIRONMENT=production from the main service: Render
 * sets IS_PULL_REQUEST=true there.
 */
const ENVIRONMENTS = ['production', 'preview'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

function detect(): Environment {
  if (process.env.IS_PULL_REQUEST === 'true') return 'preview';
  const value = process.env.ENVIRONMENT || 'production';
  if (!(ENVIRONMENTS as readonly string[]).includes(value)) {
    throw new Error(`Invalid ENVIRONMENT: "${value}" (allowed values: ${ENVIRONMENTS.join(', ')})`);
  }
  return value as Environment;
}

const DEFAULT_UNAVAILABLE_HOLD_MINUTES = 30;
const MAX_UNAVAILABLE_HOLD_MINUTES = 24 * 60;

/** How long an unavailable player stays so after losing the connection (UNAVAILABLE_HOLD_MINUTES), in ms. */
export function unavailableHoldMs(value = process.env.UNAVAILABLE_HOLD_MINUTES): number {
  const minutes = value?.trim() ? Number(value) : DEFAULT_UNAVAILABLE_HOLD_MINUTES;
  if (!(minutes >= 0 && minutes <= MAX_UNAVAILABLE_HOLD_MINUTES)) {
    throw new Error(
      `Invalid UNAVAILABLE_HOLD_MINUTES: "${value}" (allowed values: 0 to ${MAX_UNAVAILABLE_HOLD_MINUTES})`,
    );
  }
  return minutes * 60_000;
}

const MAX_BACKGROUND_SECONDS = 24 * 60 * 60;

/** A time in the background, read in seconds from the variable `name`, in ms. */
function backgroundMs(name: string, value: string | undefined, fallback: number): number {
  const seconds = value?.trim() ? Number(value) : fallback;
  if (!(seconds >= 1 && seconds <= MAX_BACKGROUND_SECONDS)) {
    throw new Error(`Invalid ${name}: "${value}" (allowed values: 1 to ${MAX_BACKGROUND_SECONDS})`);
  }
  return seconds * 1000;
}

/** How long the site can stay in the background before the player shows as away (AWAY_AFTER_SECONDS), in ms. */
export const awayAfterMs = (value = process.env.AWAY_AFTER_SECONDS) =>
  backgroundMs('AWAY_AFTER_SECONDS', value, 5 * 60);

/** Same, before they show as offline (OFFLINE_AFTER_SECONDS), in ms. */
export const offlineAfterMs = (value = process.env.OFFLINE_AFTER_SECONDS) =>
  backgroundMs('OFFLINE_AFTER_SECONDS', value, 30 * 60);

export const ENVIRONMENT = detect();
export const isPreview = ENVIRONMENT === 'preview';
