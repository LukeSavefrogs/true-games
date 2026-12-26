import { t, plural, ph } from '@lingui/core/macro';
import { roomHasWinner, type PlayerId, type RoomView } from '@veroplay/shared';
import { Check, Hourglass, LogOut } from 'lucide-react';
import { listNames } from '../i18n';
import { Avatar } from './Avatar';

interface Props {
  room: RoomView;
  me: PlayerId;
  /** Why the rematch can't start (e.g. not enough players), shown in place of the hint. */
  blocked?: string | null;
}

/**
 * After an online game: who asked for the rematch, who is still to answer
 * and who left the room. Once everyone asked, the room goes back to the lobby.
 * Without a winner there's nothing to win back, so it's called a new game.
 */
export function RematchStatus({ room, me, blocked }: Props) {
  const winnable = roomHasWinner(room.gameId, room.options);
  const asked = new Set(room.rematch);
  const others = room.players.filter((p) => p.id !== me && asked.has(p.id)).map((p) => p.name);
  let hint: string;
  if (blocked) hint = blocked;
  else if (asked.has(me))
    hint = winnable
      ? t`You asked for a rematch: once everyone asks, you go back to the room to choose the rules. Tap again to cancel.`
      : t`You asked for a new game: once everyone asks, you go back to the room to choose the rules. Tap again to cancel.`;
  else if (others.length > 0) {
    const names = listNames(others);
    hint = winnable
      ? plural(others.length, { one: `${ph({ names })} wants a rematch!`, other: `${ph({ names })} want a rematch!` })
      : plural(others.length, {
          one: `${ph({ names })} wants a new game!`,
          other: `${ph({ names })} want a new game!`,
        });
  } else
    hint = winnable
      ? t`Once everyone asks for a rematch, you go back to the room to choose the rules.`
      : t`Once everyone asks for a new game, you go back to the room to choose the rules.`;
  return (
    <div className="rematch-status">
      <ul className="rematch-votes" aria-label={winnable ? t`Rematch` : t`New game`}>
        {room.players.map((p) => {
          const yes = asked.has(p.id);
          return (
            <li key={p.id} className={yes ? 'yes' : 'waiting'}>
              <Avatar id={p.avatar} name={p.name} size={22} frame={p.frame} />
              <span className="name">{p.id === me ? t`You` : p.name}</span>
              {yes ? (
                <Check
                  size={16}
                  aria-label={
                    winnable
                      ? t({ message: 'Asked for a rematch', context: 'one player' })
                      : t({ message: 'Asked for a new game', context: 'one player' })
                  }
                />
              ) : (
                <Hourglass size={14} aria-label={t`Hasn't answered yet`} />
              )}
            </li>
          );
        })}
        {room.gone.map((p) => (
          <li key={p.id} className="gone" title={t`Left the room`}>
            <Avatar id={p.avatar} name={p.name} size={22} frame={p.frame} />
            <span className="name">{p.name}</span>
            <LogOut size={14} aria-label={t`Left the room`} />
          </li>
        ))}
      </ul>
      <p className={blocked ? 'rematch-hint blocked' : 'rematch-hint'} role="status">
        {hint}
      </p>
    </div>
  );
}
