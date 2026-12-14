import { t, ph } from '@lingui/core/macro';
import type { RoomView } from '@veroplay/shared';
import { Check, Send, UserPlus, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { inviteFriend, useFriends } from '../net/friends';
import { Avatar } from './Avatar';
import { hasTeams } from './ChallengeDialog';
import { byPresence, invitable, PresenceTag } from './PresenceTag';

/** "Invita amici" in a room's lobby: online friends get an invite to this room. */
export function RoomInvites({ room }: { room: RoomView }) {
  const { view } = useFriends();
  const dialog = useRef<HTMLDialogElement>(null);
  const [sent, setSent] = useState<Record<string, 'team' | 'invite'>>({});
  const [error, setError] = useState<string | null>(null);
  // Invites sent to a previous room don't count.
  useEffect(() => setSent({}), [room.code]);

  if (!view) return null;
  const inRoom = new Set(room.players.map((p) => p.id));
  const friends = view.friends.filter((f) => !inRoom.has(f.id)).sort(byPresence);
  const teams = hasTeams(room.gameId, room.options);

  async function invite(id: string, team: boolean) {
    const res = await inviteFriend(id, team);
    setError(res);
    if (!res) setSent((s) => ({ ...s, [id]: team ? 'team' : 'invite' }));
  }

  return (
    <>
      <button className="btn" onClick={() => dialog.current?.showModal()}>
        <UserPlus size={18} /> {t`Invita amici`}
      </button>
      <dialog
        ref={dialog}
        className="modal"
        aria-label={t`Invita amici`}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="rules-head">
          <h2>{t`Invita amici`}</h2>
          <button className="icon-btn" onClick={() => dialog.current?.close()} aria-label={t`Chiudi`}>
            <X size={18} />
          </button>
        </div>
        {teams && <p className="hint">{t`Nelle partite a coppie, «In squadra» mette l'amico nella tua squadra.`}</p>}
        {friends.length === 0 ? (
          <p className="muted">
            {t`Nessun amico da invitare.`} <Link to="/friends">{t`Aggiungi amici`}</Link>
          </p>
        ) : (
          <ul className="people">
            {friends.map((f) => (
              <li key={f.id} className="person">
                <Avatar id={f.avatar} name={f.name} size={32} />
                <span className="person-main">
                  <b>{f.name}</b>
                  <PresenceTag status={f.status} />
                </span>
                <span className="person-actions">
                  {sent[f.id] ? (
                    <span className="muted with-icon">
                      <Check size={16} /> {sent[f.id] === 'team' ? t`Invitato in squadra` : t`Invitato`}
                    </span>
                  ) : (
                    <>
                      <button
                        className="btn small primary"
                        disabled={!invitable(f.status)}
                        aria-label={t`Invita ${ph({ name: f.name })}`}
                        onClick={() => invite(f.id, false)}
                      >
                        <Send size={16} /> {t`Invita`}
                      </button>
                      {teams && (
                        <button className="btn small" disabled={!invitable(f.status)} onClick={() => invite(f.id, true)}>
                          <Users size={16} /> {t`In squadra`}
                        </button>
                      )}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="error">{error}</p>}
      </dialog>
    </>
  );
}
