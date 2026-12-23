import { Popover } from '@base-ui/react/popover';
import { t, ph } from '@lingui/core/macro';
import { REINVITE_MS, type RoomView } from '@veroplay/shared';
import { Bell, Check, Send, Share2, UserPlus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { inviteFriend, useFriends } from '../net/friends';
import { shareRoom } from '../net/share';
import { Avatar } from './Avatar';
import { hasTeams } from './ChallengeDialog';
import { Dialog } from './Dialog';
import { byPresence, invitable, PresenceTag } from './PresenceTag';
import { Button } from './ui/Button';

/** "Invita amici" in a room's lobby: online friends get an invite to this room, offline ones the link to it, sent with another app. */
export function RoomInvites({ room }: { room: RoomView }) {
  const { view } = useFriends();
  const [open, setOpen] = useState(false);
  /** Friends invited from here: how and when. */
  const [sent, setSent] = useState<Record<string, { team: boolean; at: number }>>({});
  /** Offline friend whose link was just copied, where the device can't share it. */
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now);
  // Invites sent to a previous room don't count.
  useEffect(() => setSent({}), [room.code]);
  // The friend may have missed or dismissed the invite: after a while it can be sent again.
  const waiting = Object.values(sent).some((s) => now - s.at < REINVITE_MS);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  if (!view) return null;
  const inRoom = new Set(room.players.map((p) => p.id));
  const friends = view.friends.filter((f) => !inRoom.has(f.id)).sort(byPresence);
  const teams = !room.tournament && hasTeams(room.gameId, room.options);

  async function invite(id: string, team: boolean) {
    const res = await inviteFriend(id, team);
    setError(res);
    if (!res) {
      const at = Date.now();
      setSent((s) => ({ ...s, [id]: { team, at } }));
      setNow(at);
    }
  }

  async function share(id: string) {
    setError(null);
    if (!(await shareRoom(room.code))) return;
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
  }

  return (
    <>
      <Button className="btn" onClick={() => setOpen(true)}>
        <UserPlus size={18} /> {t`Invita amici`}
      </Button>
      {open && (
        <Dialog title={t`Invita amici`} onClose={() => setOpen(false)}>
          {teams && <p className="hint">{t`Nelle partite a coppie, «In squadra» mette l'amico nella tua squadra.`}</p>}
          {friends.some((f) => f.status === 'offline') && (
            <p className="hint">{t`Agli amici offline mandi il link della stanza con un'altra app.`}</p>
          )}
          {friends.length === 0 ? (
            <p className="muted">
              {t`Nessun amico da invitare.`} <Link to="/friends">{t`Aggiungi amici`}</Link>
            </p>
          ) : (
            <ul className="people room-invites">
              {friends.map((f) => {
                const last = sent[f.id];
                const just = last && now - last.at < REINVITE_MS;
                const disabled = !invitable(f) || !!just;
                const offline = f.status === 'offline';
                const linkCopied = copied === f.id;
                const done = (
                  <>
                    <Check size={16} /> {t`Invitato`}
                  </>
                );
                return (
                  <li key={f.id} className="person">
                    <Avatar id={f.avatar} name={f.name} size={32} />
                    <span className="person-main">
                      <b>{f.name}</b>
                      <span className="person-status">
                        <PresenceTag status={f.status} />
                        {offline && f.notifiable && <NotifiableTag />}
                      </span>
                    </span>
                    <span className="person-actions">
                      <Button
                        className="btn small primary"
                        disabled={disabled && !offline}
                        focusableWhenDisabled
                        aria-label={
                          linkCopied
                            ? t`Link copiato`
                            : last
                              ? t`Invita di nuovo ${ph({ name: f.name })}`
                              : t`Invita ${ph({ name: f.name })}`
                        }
                        onClick={() => {
                          if (offline) void share(f.id);
                          // Offline friends with notifications on get the invite too.
                          if (!disabled) void invite(f.id, false);
                        }}
                      >
                        {linkCopied ? (
                          <>
                            <Check size={16} /> {t`Link copiato`}
                          </>
                        ) : just && !last.team ? (
                          done
                        ) : (
                          <>
                            {offline ? <Share2 size={16} /> : <Send size={16} />}{' '}
                            {last ? t`Invita di nuovo` : t`Invita`}
                          </>
                        )}
                      </Button>
                      {teams && (
                        <Button
                          className="btn small"
                          disabled={disabled}
                          focusableWhenDisabled
                          onClick={() => invite(f.id, true)}
                        >
                          {just && last.team ? (
                            done
                          ) : (
                            <>
                              <Users size={16} /> {t`In squadra`}
                            </>
                          )}
                        </Button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {/* Always there, so screen readers announce the text when it appears. */}
          <span className="sr-only" role="status">
            {copied && t`Link copiato`}
          </span>
          {error && <p className="error">{error}</p>}
        </Dialog>
      )}
    </>
  );
}

/** Tells that a friend gets notifications; passing over it or tapping it says what that means. */
function NotifiableTag() {
  return (
    <Popover.Root>
      <Popover.Trigger className="presence notifiable" openOnHover delay={150}>
        <Bell size={13} aria-hidden /> <span>{t`Notifiche attive`}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={6} collisionPadding={8}>
          <Popover.Popup className="tip" aria-label={t`Notifiche attive`}>
            <Popover.Description>{t`Oltre al link che mandi tu, riceve una notifica con l'invito, anche ad app chiusa.`}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
