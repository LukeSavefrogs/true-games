import { t } from '@lingui/core/macro';
import { useEffect, useState } from 'react';
import { skipLoading } from '../net/session';
import { Button } from './ui/Button';

// After this long (ms), explain the wait and offer to go on without the server.
const SLOW_MS = 8_000;

/** Full-screen cover while the player's account and favorites load. */
export function LoadingScreen() {
  const [slow, setSlow] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <div className="loading-screen" role="status" aria-live="polite" aria-busy="true">
      <img src="/logo.png" alt="" />
      <div className="loading-spinner" aria-hidden="true" />
      <p>{t`Loading…`}</p>
      {(slow || offline) && (
        <>
          <p className="hint">
            {offline
              ? t`You're offline: you can play on this device.`
              : t`The server is starting up, it may take up to a minute.`}
          </p>
          <Button className="btn" onClick={skipLoading}>
            {t`Continue without waiting`}
          </Button>
        </>
      )}
    </div>
  );
}
