import { t } from '@lingui/core/macro';
import { Download, Share } from 'lucide-react';

import { dismissInstall, install, useInstallOffer } from '../install';
import { Button } from './ui/Button';

/** Suggests installing TRUESAVE on the home screen. */
export function InstallBanner() {
  const offer = useInstallOffer();
  if (!offer) return null;
  return (
    <div className="banner" role="status">
      <Download size={18} aria-hidden />
      {offer === 'prompt' ? (
        <span>{t`Installa TRUESAVE per aprirlo come un'app, anche a schermo intero.`}</span>
      ) : (
        <span>
          {t`Installa TRUESAVE: tocca`} <Share size={16} aria-label={t`Condividi`} className="inline-icon" />{' '}
          {t`e poi «Aggiungi alla schermata Home».`}
        </span>
      )}
      <div className="banner-actions">
        <Button className="btn" onClick={dismissInstall}>
          {t`Non ora`}
        </Button>
        {offer === 'prompt' && (
          <Button className="btn primary" onClick={() => void install()}>
            {t`Installa`}
          </Button>
        )}
      </div>
    </div>
  );
}
