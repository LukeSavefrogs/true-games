import { t } from '@lingui/core/macro';
import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { disablePush, enablePush, needsInstall, onPushOpen, refreshPush, usePushStatus } from '../net/push';

/** Notifications section of the profile: invites and friend requests on this device, even with the app closed. */
export function PushSection() {
  const status = usePushStatus();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void refreshPush(), []);

  async function toggle(on: boolean) {
    setBusy(true);
    setError(null);
    setError(await (on ? enablePush() : disablePush()));
    setBusy(false);
  }

  const note =
    status === 'unsupported'
      ? needsInstall()
        ? t`Su iPhone e iPad aggiungi prima TRUESAVE alla schermata Home, poi attivale dall'app.`
        : t`Questo browser non può ricevere notifiche.`
      : status === 'unavailable'
        ? t`Le notifiche non sono disponibili in questo momento.`
        : status === 'denied'
          ? t`Hai bloccato le notifiche di TRUESAVE: riattivale dalle impostazioni del browser.`
          : null;

  return (
    <section className="card stack push-settings">
      <h2>{t`Notifiche`}</h2>
      <label className="game-option">
        <input
          type="checkbox"
          checked={status === 'on'}
          disabled={busy || (status !== 'on' && status !== 'off')}
          onChange={(e) => void toggle(e.target.checked)}
        />
        <span>
          <span className="with-icon">
            <Bell size={18} /> {t`Notifiche su questo dispositivo`}
          </span>
          <small className="muted">
            {t`Inviti a giocare e richieste di amicizia, anche con l'app chiusa. Gli amici possono invitarti anche quando sei offline.`}
          </small>
        </span>
      </label>
      {note && <p className="hint">{note}</p>}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

/** A tap on a notification while the app is open moves to its page, without reloading. */
export function PushNavigation() {
  const navigate = useNavigate();
  useEffect(() => onPushOpen((path) => void navigate(path)), [navigate]);
  return null;
}
