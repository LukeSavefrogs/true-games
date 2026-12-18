import { t } from '@lingui/core/macro';

/** An inline error with a way to try again, for data a page loads by itself. */
export function RetryError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <p className="error retry-error" role="alert">
      {error}{' '}
      <button type="button" className="link-btn" onClick={onRetry}>
        {t`Riprova`}
      </button>
    </p>
  );
}
