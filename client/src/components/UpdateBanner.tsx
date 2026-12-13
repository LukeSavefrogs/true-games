import { t } from '@lingui/core/macro';
import { RefreshCw } from 'lucide-react';
import { useLocation } from 'react-router';

import { applyUpdate, useUpdateReady } from '../pwa';

/** Pages where a reload would interrupt a game: the banner waits until the player leaves. */
const isBusy = (path: string) => /^\/(room|watch)\//.test(path) || /^\/game\/[^/]+\/[^/]+/.test(path);

/** Asks the player to reload when a new version of the app is ready. */
export function UpdateBanner() {
  const ready = useUpdateReady();
  const { pathname } = useLocation();
  if (!ready || isBusy(pathname)) return null;
  return (
    <div className="banner" role="status">
      <RefreshCw size={18} aria-hidden />
      <span>{t`È disponibile una nuova versione di TRUESAVE.`}</span>
      <button className="btn primary" onClick={applyUpdate}>
        {t`Aggiorna`}
      </button>
    </div>
  );
}
