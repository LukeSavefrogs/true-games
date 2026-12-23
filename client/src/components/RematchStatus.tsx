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
      ? t`Hai chiesto la rivincita: quando la chiedono tutti, si torna alla stanza per scegliere le regole. Tocca di nuovo per annullare.`
      : t`Hai chiesto una nuova partita: quando la chiedono tutti, si torna alla stanza per scegliere le regole. Tocca di nuovo per annullare.`;
  else if (others.length > 0) {
    const names = listNames(others);
    hint = winnable
      ? plural(others.length, {
          one: `${ph({ names })} vuole la rivincita!`,
          other: `${ph({ names })} vogliono la rivincita!`,
        })
      : plural(others.length, {
          one: `${ph({ names })} vuole una nuova partita!`,
          other: `${ph({ names })} vogliono una nuova partita!`,
        });
  } else
    hint = winnable
      ? t`Quando tutti chiedono la rivincita, si torna alla stanza per scegliere le regole.`
      : t`Quando tutti chiedono una nuova partita, si torna alla stanza per scegliere le regole.`;
  return (
    <div className="rematch-status">
      <ul className="rematch-votes" aria-label={winnable ? t`Rivincita` : t`Nuova partita`}>
        {room.players.map((p) => {
          const yes = asked.has(p.id);
          return (
            <li key={p.id} className={yes ? 'yes' : 'waiting'}>
              <Avatar id={p.avatar} name={p.name} size={22} frame={p.frame} />
              <span className="name">{p.id === me ? t`Tu` : p.name}</span>
              {yes ? (
                <Check size={16} aria-label={winnable ? t`Ha chiesto la rivincita` : t`Ha chiesto una nuova partita`} />
              ) : (
                <Hourglass size={14} aria-label={t`Non ha ancora risposto`} />
              )}
            </li>
          );
        })}
        {room.gone.map((p) => (
          <li key={p.id} className="gone" title={t`Ha lasciato la stanza`}>
            <Avatar id={p.avatar} name={p.name} size={22} frame={p.frame} />
            <span className="name">{p.name}</span>
            <LogOut size={14} aria-label={t`Ha lasciato la stanza`} />
          </li>
        ))}
      </ul>
      <p className={blocked ? 'rematch-hint blocked' : 'rematch-hint'} role="status">
        {hint}
      </p>
    </div>
  );
}
