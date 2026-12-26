import { t } from '@lingui/core/macro';
import { Hourglass, RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Why moves can't reach the server right now. */
export type ConnectionProblem = 'lost' | 'stalled' | 'updating';

/** A lost connection back within this long isn't worth a notice. */
const SHOW_AFTER_MS = 500;

/**
 * A card in the middle of the screen, over a veil, while moves can't reach the
 * server, so it's seen wherever the page is scrolled. Taps pass through to the
 * page (e.g. to leave), but the board under it is inert.
 */
export function ConnectionNotice({ problem }: { problem: ConnectionProblem | null }) {
  const [shown, setShown] = useState<ConnectionProblem | null>(null);
  useEffect(() => {
    if (problem !== 'lost') {
      setShown(problem);
      return;
    }
    const timer = setTimeout(() => setShown(problem), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [problem]);
  if (!problem || !shown) return null;

  const [Icon, title, text] =
    problem === 'updating'
      ? [RefreshCw, t`Server update`, t`The game resumes shortly…`]
      : problem === 'lost'
        ? [WifiOff, t`Connection lost`, t`Reconnecting…`]
        : [Hourglass, t`The server isn't answering`, t`Please wait: moves are paused`];
  return (
    <>
      <div className="connection-veil" />
      <div className="connection-notice" role="status" aria-live="polite">
        <span className="connection-spinner" aria-hidden="true">
          <Icon size={22} />
        </span>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
    </>
  );
}
