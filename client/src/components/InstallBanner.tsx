import { Download, Share } from 'lucide-react';
import { t } from '../i18n';
import { dismissInstall, install, useInstallOffer } from '../install';

/** Suggests installing TRUESAVE on the home screen. */
export function InstallBanner() {
  const offer = useInstallOffer();
  if (!offer) return null;
  return (
    <div className="banner" role="status">
      <Download size={18} aria-hidden />
      {offer === 'prompt' ? (
        <span>{t("Installa TRUESAVE per aprirlo come un'app, anche a schermo intero.")}</span>
      ) : (
        <span>
          {t('Installa TRUESAVE: tocca')} <Share size={16} aria-label={t('Condividi')} className="inline-icon" />{' '}
          {t('e poi «Aggiungi alla schermata Home».')}
        </span>
      )}
      <div className="banner-actions">
        <button className="btn" onClick={dismissInstall}>
          {t('Non ora')}
        </button>
        {offer === 'prompt' && (
          <button className="btn primary" onClick={() => void install()}>
            {t('Installa')}
          </button>
        )}
      </div>
    </div>
  );
}
