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
      {t`Torna indietro`}
    </Button>
  );
}

export function GamesLink() {
  return (
    <Link to="/games" className="btn primary">
      {t`Vai ai giochi`}
    </Link>
  );
}

export function NotFoundPage() {
  return (
    <ErrorState
      icon={<Compass />}
      title={t`Pagina non trovata`}
      message={t`Il link potrebbe essere sbagliato, o la pagina non esiste più.`}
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
      title={t`Qualcosa è andato storto`}
      message={t`Si è verificato un errore imprevisto. Riprova, o torna alla lista dei giochi.`}
    >
      <Button className="btn primary" onClick={resetErrorBoundary}>
        {t`Riprova`}
      </Button>
      <Link to="/games" className="btn">
        {t`Vai ai giochi`}
      </Link>
      {details && (
        <details className="error-details">
          <summary>{t`Dettagli tecnici`}</summary>
          <code>{details}</code>
        </details>
      )}
    </ErrorState>
  );
}
