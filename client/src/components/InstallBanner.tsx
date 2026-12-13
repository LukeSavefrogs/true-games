import { Download, Share } from 'lucide-react';
import { dismissInstall, install, useInstallOffer } from '../install';

/** Suggests installing TRUESAVE on the home screen. */
export function InstallBanner() {
  const offer = useInstallOffer();
  if (!offer) return null;
  return (
    <div className="banner" role="status">
      <Download size={18} aria-hidden />
      {offer === 'prompt' ? (
        <span>Installa TRUESAVE per aprirlo come un'app, anche a schermo intero.</span>
      ) : (
        <span>
          Installa TRUESAVE: tocca <Share size={16} aria-label="Condividi" className="inline-icon" /> e poi «Aggiungi
          alla schermata Home».
        </span>
      )}
      <div className="banner-actions">
        <button className="btn" onClick={dismissInstall}>
          Non ora
        </button>
        {offer === 'prompt' && (
          <button className="btn primary" onClick={() => void install()}>
            Installa
          </button>
        )}
      </div>
    </div>
  );
}
