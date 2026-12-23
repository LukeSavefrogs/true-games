import { t } from '@lingui/core/macro';
import { AVATARS, type Account } from '@veroplay/shared';
import { Download, Share } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { dismissInstall, install, useInstallOffer } from '../install';
import { answerOnboarding } from '../net/onboarding';
import { refreshPush, usePushStatus } from '../net/push';
import { AvatarGrid } from './AvatarPicker';
import { Dialog } from './Dialog';
import { snoozePushBanner } from './PushBanner';
import { PushSwitch } from './PushSettings';
import { TOUR_STATE } from './Tour';
import { Button } from './ui/Button';
import { VisibilityChoice } from './VisibilitySettings';

const STEPS = ['avatar', 'visibility', 'install', 'push', 'tour'] as const;
type Step = (typeof STEPS)[number];

const FREE_AVATARS = AVATARS.filter((a) => a.unlock.kind === 'free');

/** First settings of a new account, one at a time, then the tour of the site. Closed halfway, the invite stays. */
export function OnboardingDialog({ account, onClose }: { account: Account; onClose: () => void }) {
  const navigate = useNavigate();
  const offer = useInstallOffer();
  const push = usePushStatus();
  // Checked now: right after the page opens, the service worker may not be there yet.
  useEffect(() => void refreshPush(), []);
  const [step, setStep] = useState<Step>('avatar');
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  // Screen readers start again from the title of each step.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on every step
  useEffect(() => {
    if (!first.current) heading.current?.focus();
    first.current = false;
  }, [step]);

  /** Only what this device can do; the step on the screen stays, whatever is chosen in it. */
  const available = (s: Step) =>
    s === step ||
    (s === 'install' ? offer !== null : s === 'push' ? push === 'off' || push === 'on' || push === 'loading' : true);
  const steps = STEPS.filter(available);
  const at = steps.indexOf(step);

  const titles: Record<Step, string> = {
    avatar: t`Scegli il tuo avatar`,
    visibility: t`Chi può trovarti?`,
    install: t`Installa l'app`,
    push: t`Attiva le notifiche`,
    tour: t`Tutto pronto!`,
  };

  function next() {
    // Seen here: the banners of the home don't ask again right away.
    if (step === 'install') dismissInstall();
    if (step === 'push' && push === 'off') snoozePushBanner();
    setStep(steps[at + 1]);
  }

  function finish(tour: boolean) {
    answerOnboarding();
    if (tour) void navigate('/games', { replace: true, state: TOUR_STATE });
  }

  return (
    <Dialog
      title={titles[step]}
      heading={
        <h2 ref={heading} tabIndex={-1}>
          {titles[step]}
        </h2>
      }
      className="onboarding"
      initialFocus={heading}
      onClose={onClose}
    >
      <div className="stack">
        <p className="hint">{t`Passo ${at + 1} di ${steps.length}`}</p>
        {step === 'avatar' && (
          <>
            <AvatarGrid username={account.username} current={account.avatar} avatars={FREE_AVATARS} />
            <p className="hint">{t`Giocando ne sblocchi altri: li trovi nel tuo profilo.`}</p>
          </>
        )}
        {step === 'visibility' && (
          <div className="stack visibility">
            <VisibilityChoice account={account} />
            <p className="hint">{t`Puoi cambiare idea quando vuoi, dal profilo.`}</p>
          </div>
        )}
        {step === 'install' && (
          <>
            <p>{t`TRUESAVE si apre come un'app, anche a schermo intero, e tanti giochi funzionano senza connessione.`}</p>
            {offer === 'prompt' ? (
              <Button className="btn" onClick={() => void install().then((done) => done && next())}>
                <Download size={18} /> {t`Installa`}
              </Button>
            ) : (
              <p>
                {t`Installa TRUESAVE: tocca`} <Share size={16} aria-label={t`Condividi`} className="inline-icon" />{' '}
                {t`e poi «Aggiungi alla schermata Home».`} {t`Serve anche per ricevere le notifiche.`}
              </p>
            )}
          </>
        )}
        {step === 'push' && <PushSwitch />}
        {step === 'tour' && (
          <p>{t`Facciamo un giro veloce del sito? Lo ritrovi quando vuoi nel menu in alto a destra, alla voce «Tutorial».`}</p>
        )}
        <div className="row">
          {at > 0 && (
            <Button className="btn" onClick={() => setStep(steps[at - 1])}>
              {t`Indietro`}
            </Button>
          )}
          {step === 'tour' ? (
            <>
              <Button className="btn grow" onClick={() => finish(false)}>
                {t`Salta`}
              </Button>
              <Button className="btn primary grow" onClick={() => finish(true)}>
                {t`Inizia il giro`}
              </Button>
            </>
          ) : (
            <Button className="btn primary grow" onClick={next}>
              {t`Avanti`}
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
