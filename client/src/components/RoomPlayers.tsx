import { ph, plural, t } from '@lingui/core/macro';
import type { RoomView } from '@veroplay/shared';
import { Crown, Eye, LogOut, WifiOff } from 'lucide-react';
import type { ShownReactions } from '../net/useReactions';
import { Avatar } from './Avatar';
import { PlayerTitle } from './PlayerTitle';
import { ReactionBubble } from './Reactions';

/** Everyone in the room, who left included, with the reactions they send. */
export function RoomPlayers({ room, me, reactions }: { room: RoomView; me: string; reactions: ShownReactions }) {
  return (
    <ul className="players">
      {room.players.map((p, i) => (
        <li key={p.id} className={p.connected ? '' : 'offline'}>
          <Avatar id={p.avatar} name={p.name} size={26} frame={p.frame} />
          {p.name}
          <PlayerTitle id={p.title} />
          {p.id === me && ` (${t`tu`})`}
          {p.id === room.hostId && <Crown size={14} className="crown" aria-label={t`Host`} />}
          {!p.connected && <WifiOff size={14} aria-label={t`Scollegato`} />}
          {room.teams && (
            <span className={`team-tag team-${room.teams[i]}`}>{t`Squadra ${ph({ n: room.teams[i] + 1 })}`}</span>
          )}
          {reactions[p.id] && <ReactionBubble key={reactions[p.id].key} reaction={reactions[p.id].reaction} />}
        </li>
      ))}
      {room.gone.map((p) => (
        <li key={p.id} className="offline gone" title={t`Ha lasciato la stanza`}>
          <Avatar id={p.avatar} name={p.name} size={26} frame={p.frame} />
          {p.name}
          <LogOut size={14} aria-label={t`Ha lasciato la stanza`} />
        </li>
      ))}
      {Array.from({ length: Math.max(0, room.minPlayers - room.players.length - room.gone.length) }, (_, i) => (
        <li key={`empty-${i}`} className="empty">{t`In attesa…`}</li>
      ))}
    </ul>
  );
}

/** How many spectator screens are open, if any. */
export function RoomSpectators({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p className="hint with-icon room-spectators">
      <Eye size={14} /> {plural(count, { one: `# schermo spettatore`, other: `# schermi spettatore` })}
    </p>
  );
}
