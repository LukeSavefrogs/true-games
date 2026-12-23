import { t } from '@lingui/core/macro';
import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useInstallOffer } from '../install';
import { useAccount } from '../net/account';
import { enablePush, refreshPush, usePushStatus } from '../net/push';
import { Button } from './ui/Button';

const KEY = 'veroplay:push-banner';
/** After "Non ora" the banner comes back after this long. */
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

const snoozed = () => Date.now() - Number(localStorage.getItem(KEY) ?? 0) < SNOOZE_MS;

/** Hides the banner for two weeks. */
export const snoozePushBanner = () => localStorage.setItem(KEY, String(Date.now()));

/**
 * Suggests turning on notifications, to accounts that can get them on this
 * device and haven't yet. With `afterInstall` (pages with the install banner)
 * it waits until that one is gone, so they never show together.
 */
export function PushBanner({ afterInstall = false }: { afterInstall?: boolean }) {
  const account = useAccount();
  const status = usePushStatus();
  const installOffer = useInstallOffer();
  const [hidden, setHidden] = useState(snoozed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (account && !hidden) void refreshPush();
  }, [account, hidden]);

  if (!account || hidden || (afterInstall && installOffer) || status !== 'off') return null;

  async function enable() {
    setBusy(true);
    setError(await enablePush());
    setBusy(false);
  }

  return (
    <div className="banner" role="status">
      <Bell size={18} aria-hidden />
      <span>
        {t`Attiva le notifiche: saprai subito quando un amico ti invita a giocare o ti chiede l'amicizia, anche con l'app chiusa.`}
        {error && <small className="error banner-error">{error}</small>}
      </span>
      <div className="banner-actions">
        <Button
          className="btn"
          onClick={() => {
            snoozePushBanner();
            setHidden(true);
          }}
        >
          {t`Non ora`}
        </Button>
        <Button className="btn primary" disabled={busy} onClick={() => void enable()}>
          {t`Attiva`}
        </Button>
      </div>
    </div>
  );
}
