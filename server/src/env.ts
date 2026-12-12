/**
 * Ambiente in cui gira il server: `production` (default) o `preview`.
 *
 * Si imposta con ENVIRONMENT. Le anteprime delle pull request di Render sono
 * sempre `preview`, anche se ereditano ENVIRONMENT=production dal servizio
 * principale: Render vi imposta IS_PULL_REQUEST=true.
 */
const ENVIRONMENTS = ['production', 'preview'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

function detect(): Environment {
  if (process.env.IS_PULL_REQUEST === 'true') return 'preview';
  const value = process.env.ENVIRONMENT || 'production';
  if (!(ENVIRONMENTS as readonly string[]).includes(value)) {
    throw new Error(`ENVIRONMENT non valida: "${value}" (valori ammessi: ${ENVIRONMENTS.join(', ')})`);
  }
  return value as Environment;
}

export const ENVIRONMENT = detect();
export const isPreview = ENVIRONMENT === 'preview';
