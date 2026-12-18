import { t } from '@lingui/core/macro';
import type { Presence } from '@veroplay/shared';

/** Online friends first, then those playing, then the others. */
export const byPresence = (a: { status: Presence; name: string }, b: { status: Presence; name: string }) =>
  ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name);
const ORDER: Record<Presence, number> = { online: 0, playingLocal: 1, playing: 1, offline: 2 };

/** Online, playing on their device (not in an online room) or reachable by notification: they can get an invite. */
export const invitable = ({ status, notifiable }: { status: Presence; notifiable?: boolean }) =>
  status === 'online' || status === 'playingLocal' || (status === 'offline' && !!notifiable);

/** A friend's status: a colored dot and its name. */
export function PresenceTag({ status }: { status: Presence }) {
  const label = { online: t`Online`, playing: t`In partita`, playingLocal: t`In partita`, offline: t`Offline` }[status];
  // On the device or online, it's the same for friends.
  const look = status === 'playingLocal' ? 'playing' : status;
  return (
    <span className={`presence presence-${look}`}>
      <span className="presence-dot" aria-hidden /> {label}
    </span>
  );
}
