import { t } from '@lingui/core/macro';
import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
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
    ['invite', t`Game invitations`],
    ['friend-request', t`Friend requests`],
    ['friend-accepted', t`Accepted requests`],
    ['new-game', t`New games`],
  ];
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
        ? t`On iPhone and iPad, first add TRUESAVE to the Home Screen, then turn them on from the app.`
        : t`This browser can't receive notifications.`
      : status === 'unavailable'
        ? t`Notifications aren't available right now.`
        : status === 'denied'
          ? t`You blocked TRUESAVE's notifications: allow them again in your browser settings.`
          : null;

  return (
    <section className="card stack push-settings">
      <h2>{t`Notifications`}</h2>
      <SwitchRow
        checked={status === 'on'}
        disabled={busy || (status !== 'on' && status !== 'off')}
        onChange={(on) => void toggle(on)}
      >
        <span className="with-icon">
          <Bell size={18} /> {t`Notifications on this device`}
        </span>
        <small className="muted">
          {t`Game invitations, friend requests and new games, even with the app closed. Friends can invite you even when you're offline.`}
        </small>
      </SwitchRow>
      {status === 'on' && (
        <fieldset className="push-kinds" aria-label={t`What to receive`}>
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
