import { t } from '@lingui/core/macro';
import { CircleMinus } from 'lucide-react';
import { useState } from 'react';
import { setUnavailable } from '../net/friends';
import { useUnavailable } from '../net/unavailable';
import { SwitchRow } from './ui/SwitchRow';

/** "Unavailable" in the profile: play without being disturbed, until you close the site. */
export function UnavailableSwitch() {
  const unavailable = useUnavailable();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle(on: boolean) {
    setBusy(true);
    setError(await setUnavailable(on));
    setBusy(false);
  }

  return (
    <section className="card stack">
      <SwitchRow checked={unavailable} disabled={busy} onChange={(on) => void toggle(on)}>
        <span className={`with-icon ${unavailable ? 'unavailable-on' : ''}`}>
          <CircleMinus size={18} /> {t`Unavailable`}
        </span>
        <small className="muted">
          {t`Friends don't see whether you're online or in a game, and nobody can send you invites or friend requests. It turns off when you close the site.`}
        </small>
      </SwitchRow>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
