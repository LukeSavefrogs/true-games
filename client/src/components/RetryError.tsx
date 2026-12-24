import { t } from '@lingui/core/macro';
import { Button } from './ui/Button';

/** An inline error with a way to try again, for data a page loads by itself. */
export function RetryError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <p className="error retry-error" role="alert">
      {error}{' '}
      <Button className="link-btn" onClick={onRetry}>
        {t`Try again`}
      </Button>
    </p>
  );
}
