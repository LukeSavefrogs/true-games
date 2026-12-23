import { t } from '@lingui/core/macro';
import { Bell } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { PushKind } from '@veroplay/shared';
import {
  disablePush,
  enablePush,
  needsInstall,
  onPushOpen,
  refreshPush,
  setPushKind,
  usePushKindsOff,
  usePushStatus,
} from '../net/push';
import { SwitchRow } from './ui/SwitchRow';

/** Notifications section of the profile: invites, friend requests and new games on this device, even with the app closed. */
export function PushSection() {
  const status = usePushStatus();
  const off = usePushKindsOff();
  const kinds: [PushKind, string][] = [
    ['invite', t`Inviti a giocare`],
    ['friend-request', t`Richieste di amicizia`],
    ['friend-accepted', t`Richieste accettate`],
    ['new-game', t`Nuovi giochi`],
  ];
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="card stack push-settings">
      <h2>{t`Notifiche`}</h2>
      <PushSwitch>
        {status === 'on' && (
          <fieldset className="push-kinds" aria-label={t`Cosa ricevere`}>
            {kinds.map(([kind, label]) => (
              <SwitchRow
                key={kind}
                checked={!off.includes(kind)}
                onChange={async (on) => setError(await setPushKind(kind, on))}
              >
                {label}
              </SwitchRow>
            ))}
          </fieldset>
        )}
        {error && <p className="error">{error}</p>}
      </PushSwitch>
    </section>
  );
}

/** Turns the notifications of this device on and off, saying why when it can't; `children` go right below. */
export function PushSwitch({ children }: { children?: ReactNode }) {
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
    <>
      <SwitchRow
        checked={status === 'on'}
        disabled={busy || (status !== 'on' && status !== 'off')}
        onChange={(on) => void toggle(on)}
      >
        <span className="with-icon">
          <Bell size={18} /> {t`Notifiche su questo dispositivo`}
        </span>
        <small className="muted">
          {t`Inviti a giocare, richieste di amicizia e nuovi giochi, anche con l'app chiusa. Gli amici possono invitarti anche quando sei offline.`}
        </small>
      </SwitchRow>
      {children}
      {note && <p className="hint">{note}</p>}
      {error && <p className="error">{error}</p>}
    </>
  );
}

/** A tap on a notification while the app is open moves to its page, without reloading. */
export function PushNavigation() {
  const navigate = useNavigate();
  useEffect(() => onPushOpen((path) => void navigate(path)), [navigate]);
  return null;
}
