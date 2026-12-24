import * as z from 'zod/mini';

/** Blank text counts as unset (`Number` would read '' and spaces as 0). */
const trimmed = z.transform((value: unknown): unknown =>
  typeof value === 'string' ? value.trim() || undefined : undefined,
);
const nonNegative = z.coerce.number().check(z.minimum(0));
const https = z.url({ protocol: /^https$/ });

/**
 * Every `VITE_*` build setting, with its default. They are read when the
 * client is built (see docs/developer/en/getting-started.md and deploy.md):
 * an invalid value counts as unset.
 */
export const envSchema = z.object({
  /** Pause in card games before the next player can move, in ms. */
  VITE_TURN_GAP_MS: z.catch(z.pipe(trimmed, z._default(nonNegative, 500)), 500),
  /** Idle time before "Tocca a te" in every game, in ms (unset: each game's own wait). */
  VITE_TURN_REMINDER_MS: z.catch(z.pipe(trimmed, z.optional(nonNegative)), undefined),
  /** How much longer a computer's pause can be, in percent. */
  VITE_CPU_PAUSE_LONGER_PERCENT: z.catch(z.pipe(trimmed, z._default(nonNegative, 20)), 20),
  /** Invite to the Discord server, https (unset: no Discord button). */
  VITE_DISCORD_URL: z.catch(z.pipe(trimmed, z.optional(https)), undefined),
  /** Invite new accounts to set up, and the tour of the site (`false`: neither). */
  VITE_ONBOARDING_ENABLED: z.catch(z.pipe(trimmed, z._default(z.stringbool(), true)), true),
});

/** The build settings, checked. */
export const env = envSchema.parse(import.meta.env);
