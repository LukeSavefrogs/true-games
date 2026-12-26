import { t } from '@lingui/core/macro';
import { useId, type ReactNode } from 'react';
import { getErrorMessage, type FallbackProps } from 'react-error-boundary';
import { Link, useNavigate } from 'react-router';
import Compass from '~icons/noto/compass';
import FaceSpiralEyes from '~icons/noto/face-with-spiral-eyes';
import { Button } from './ui/Button';

type Props = {
  /** A Noto emoji drawing, shown large above the title. */
  icon: ReactNode;
  title: string;
  message?: ReactNode;
  /** Buttons: the first one is usually the primary action. */
  children?: ReactNode;
};

/** A centered page for errors and dead ends: drawing, title, explanation and ways out. */
export function ErrorState({ icon, title, message, children }: Props) {
  const id = useId();
  return (
    <section className="error-page" aria-labelledby={id}>
      <div className="error-art" aria-hidden="true">
        {icon}
      </div>
      {/* Only the title and the explanation are announced, not the buttons. */}
      <div className="error-text" role="alert">
        <h1 id={id}>{title}</h1>
        {message && <p className="muted">{message}</p>}
      </div>
      {children && <div className="error-actions">{children}</div>}
    </section>
  );
}

/** Goes back when there is a page of the app to go back to (React Router keeps its index in history.state). */
export function BackButton() {
  const navigate = useNavigate();
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx <= 0) return null;
  return (
    <Button className="btn" onClick={() => navigate(-1)}>
      {t`Go back`}
    </Button>
  );
}

export function GamesLink() {
  return (
    <Link to="/games" className="btn primary">
      {t`Go to the games`}
    </Link>
  );
}

export function NotFoundPage() {
  return (
    <ErrorState
      icon={<Compass />}
      title={t`Page not found`}
      message={t`The link may be wrong, or the page no longer exists.`}
    >
      <GamesLink />
      <BackButton />
    </ErrorState>
  );
}

/** Shown by the error boundary when a page crashes while rendering. */
export function CrashFallback({ error, resetErrorBoundary }: FallbackProps) {
  const details = getErrorMessage(error);
  return (
    <ErrorState
      icon={<FaceSpiralEyes />}
      title={t`Something went wrong`}
      message={t`An unexpected error occurred. Try again, or go back to the list of games.`}
    >
      <Button className="btn primary" onClick={resetErrorBoundary}>
        {t`Try again`}
      </Button>
      <Link to="/games" className="btn">
        {t`Go to the games`}
      </Link>
      {details && (
        <details className="error-details">
          <summary>{t`Technical details`}</summary>
          <code>{details}</code>
        </details>
      )}
    </ErrorState>
  );
}
