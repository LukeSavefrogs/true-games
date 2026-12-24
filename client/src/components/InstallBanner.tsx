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
        <span>{t`Install TRUESAVE to open it like an app, even in full screen.`}</span>
      ) : (
        <span>
          {t`Install TRUESAVE: tap`} <Share size={16} aria-label={t`Share`} className="inline-icon" />{' '}
          {t`and then “Add to Home Screen”.`}
        </span>
      )}
      <div className="banner-actions">
        <Button className="btn" onClick={dismissInstall}>
          {t`Not now`}
        </Button>
        {offer === 'prompt' && (
          <Button className="btn primary" onClick={() => void install()}>
            {t`Install`}
          </Button>
        )}
      </div>
    </div>
  );
}
