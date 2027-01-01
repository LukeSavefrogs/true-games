import { t } from '@lingui/core/macro';
import type { Presence } from '@veroplay/shared';

/** Online friends first, then those playing, those away, the unavailable ones and the others. */
export const byPresence = (a: { status: Presence; name: string }, b: { status: Presence; name: string }) =>
  ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name);
const ORDER: Record<Presence, number> = { online: 0, playingLocal: 1, playing: 1, away: 2, unavailable: 3, offline: 4 };

type Reachable = Parameters<typeof byPresence>[0] & { notifiable?: boolean };
/** Same, with those away or reachable by notification right after the online ones. */
export const byReach = (a: Reachable, b: Reachable) => reach(a) - reach(b) || byPresence(a, b);
const reach = ({ status, notifiable }: Reachable) =>
  status === 'online' ? 0 : status === 'away' || (status === 'offline' && notifiable) ? 1 : 2;

/** Online, away, playing on their device (not in an online room) or reachable by notification: they can get an invite. */
export const invitable = ({ status, notifiable }: { status: Presence; notifiable?: boolean }) =>
  status === 'online' || status === 'away' || status === 'playingLocal' || (status === 'offline' && !!notifiable);

/** A friend's status: a colored dot and its name, with the name of the game they are playing if given. */
export function PresenceTag({ status, game }: { status: Presence; game?: string }) {
  const label = {
    online: t`Online`,
    playing: t`In a game`,
    playingLocal: t`In a game`,
    away: t`Away`,
    unavailable: t`Unavailable`,
    offline: t`Offline`,
  }[status];
  // On the device or online, it's the same for friends.
  const look = status === 'playingLocal' ? 'playing' : status;
  return (
    <span className={`presence presence-${look}`}>
      <span className="presence-dot" aria-hidden />{' '}
      <span className="presence-text" title={game}>
        {label}
        {game && (
          <>
            {' - '}
            <span className="presence-game">{game}</span>
          </>
        )}
      </span>
    </span>
  );
}
