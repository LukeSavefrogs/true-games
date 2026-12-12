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

export const ENVIRONMENT = detect();
export const isPreview = ENVIRONMENT === 'preview';
