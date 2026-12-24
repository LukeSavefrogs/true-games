import { t } from '@lingui/core/macro';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useAccount } from '../net/account';
import { answerOnboarding } from '../net/onboarding';
import { OnboardingDialog } from './OnboardingDialog';
import { Button } from './ui/Button';

/** Invites a new account to set itself up and take the tour. */
export function OnboardingBanner() {
  const account = useAccount();
  const [open, setOpen] = useState(false);
  if (!account) return null;
  return (
    <>
      <div className="banner" role="status">
        <Sparkles size={18} aria-hidden />
        <span>{t`Ti diamo il benvenuto su TRUESAVE! Vuoi configurare il profilo e fare un giro del sito? Basta un minuto.`}</span>
        <div className="banner-actions">
          <Button className="btn" onClick={answerOnboarding}>
            {t`No, grazie`}
          </Button>
          <Button className="btn primary" onClick={() => setOpen(true)}>
            {t`Iniziamo`}
          </Button>
        </div>
      </div>
      {open && <OnboardingDialog account={account} onClose={() => setOpen(false)} />}
    </>
  );
}
