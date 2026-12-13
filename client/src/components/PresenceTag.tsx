import { t } from '@lingui/core/macro';
import type { Presence } from '@veroplay/shared';

/** Online friends first, then those playing, then the others. */
export const byPresence = (a: { status: Presence; name: string }, b: { status: Presence; name: string }) =>
  ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name);
const ORDER: Record<Presence, number> = { online: 0, playing: 1, offline: 2 };

/** A friend's status: a colored dot and its name. */
export function PresenceTag({ status }: { status: Presence }) {
  const label = { online: t`Online`, playing: t`In partita`, offline: t`Offline` }[status];
  return (
    <span className={`presence presence-${status}`}>
      <span className="presence-dot" aria-hidden /> {label}
    </span>
  );
}
