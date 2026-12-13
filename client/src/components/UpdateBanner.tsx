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
    <div className="update-banner" role="status">
      <RefreshCw size={18} aria-hidden />
      <span>È disponibile una nuova versione di veroPlay.</span>
      <button className="btn primary" onClick={applyUpdate}>
        Aggiorna
      </button>
    </div>
  );
}
