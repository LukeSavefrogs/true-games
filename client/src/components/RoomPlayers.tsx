import { ph, plural, t } from '@lingui/core/macro';
import type { PlayerId, RoomView } from '@veroplay/shared';
import { Crown, Eye, LogOut, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ShownReactions } from '../net/useReactions';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';
import { PlayerTitle } from './PlayerTitle';
import { ReactionBubble } from './Reactions';
import { Button } from './ui/Button';

/** Everyone in the room, who left included, with the reactions they send. */
export function RoomPlayers({
  room,
  me,
  reactions,
  onHost,
}: {
  room: RoomView;
  me: string;
  reactions: ShownReactions;
  /** For the host: hands the role over to another player. */
  onHost?: (id: PlayerId) => void;
}) {
  const [heirId, setHeirId] = useState<PlayerId | null>(null);
  // Nobody if they leave meanwhile: there is nothing to confirm any more.
  const heir = onHost && room.players.find((p) => p.id === heirId && p.connected);
  // Forgotten then, or the question would open again by itself once they are back.
  useEffect(() => {
    if (heirId && !heir) setHeirId(null);
  }, [heirId, heir]);
  const list = (
    <ul className="players">
      {room.players.map((p, i) => (
        <li key={p.id} className={p.connected ? '' : 'offline'}>
          <Avatar id={p.avatar} name={p.name} size={26} frame={p.frame} />
          {p.name}
          <PlayerTitle id={p.title} />
          {p.id === me && ` (${t`you`})`}
          {p.id === room.hostId && <Crown size={14} className="crown" aria-label={t`Host`} />}
          {onHost && p.id !== me && p.connected && (
            <Button
              className="make-host"
              onClick={() => setHeirId(p.id)}
              title={t`Make host`}
              aria-label={t`Make ${ph({ name: p.name })} the host`}
            >
              <Crown size={14} aria-hidden />
            </Button>
          )}
          {!p.connected && <WifiOff size={14} aria-label={t`Disconnected`} />}
          {room.teams && (
            <span className={`team-tag team-${room.teams[i]}`}>{t`Team ${ph({ n: room.teams[i] + 1 })}`}</span>
          )}
          {reactions[p.id] && <ReactionBubble key={reactions[p.id].key} reaction={reactions[p.id].reaction} />}
        </li>
      ))}
      {room.gone.map((p) => (
        <li key={p.id} className="offline gone" title={t`Left the room`}>
          <Avatar id={p.avatar} name={p.name} size={26} frame={p.frame} />
          {p.name}
          <LogOut size={14} aria-label={t`Left the room`} />
        </li>
      ))}
      {Array.from({ length: Math.max(0, room.minPlayers - room.players.length - room.gone.length) }, (_, i) => (
        <li key={`empty-${i}`} className="empty">{t`Waiting…`}</li>
      ))}
    </ul>
  );
  return (
    <>
      {list}
      {heir && (
        <ConfirmDialog
          question={t`Make ${ph({ name: heir.name })} the host? They will choose the rules and start the game instead of you.`}
          yes={t`Make host`}
          onYes={() => {
            setHeirId(null);
            onHost(heir.id);
          }}
          onNo={() => setHeirId(null)}
        />
      )}
    </>
  );
}

/** How many spectator screens are open, if any. */
export function RoomSpectators({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p className="hint with-icon room-spectators">
      <Eye size={14} /> {plural(count, { one: '# spectator screen', other: '# spectator screens' })}
    </p>
  );
}
