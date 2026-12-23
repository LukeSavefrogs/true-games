import { Popover } from '@base-ui/react/popover';
import { t, ph } from '@lingui/core/macro';
import { REINVITE_MS, type RoomView } from '@veroplay/shared';
import { Bell, Check, Send, Share2, UserPlus, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { inviteFriend, useFriends } from '../net/friends';
import { shareRoom } from '../net/share';
import { Avatar } from './Avatar';
import { hasTeams } from './ChallengeDialog';
import { Dialog } from './Dialog';
import { byPresence, invitable, PresenceTag } from './PresenceTag';
import { Button } from './ui/Button';
import { SearchField } from './ui/SearchField';

/** "Invita amici" in a room's lobby: friends get an invite to this room, everyone else the link to it, sent with another app. */
export function RoomInvites({ room }: { room: RoomView }) {
  const { view } = useFriends();
  const [open, setOpen] = useState(false);
  /** Friends invited from here: how and when. */
  const [sent, setSent] = useState<Record<string, { team: boolean; at: number }>>({});
  /** The link was just copied, where the device can't share it. */
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState('');
  const list = useRef<HTMLUListElement>(null);
  /** Height of the whole list, kept while searching so the window doesn't move under the typing. */
  const [height, setHeight] = useState(0);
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
  const search = query.trim().toLowerCase();
  const found = friends.filter((f) => f.name.toLowerCase().includes(search));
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

  function changeQuery(value: string) {
    if (!search) setHeight(list.current?.offsetHeight ?? 0);
    setQuery(value);
  }

  function close() {
    setOpen(false);
    setQuery('');
  }

  async function share() {
    if (!(await shareRoom(room.code))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <Button className="btn" onClick={() => setOpen(true)}>
        <UserPlus size={18} /> {t`Invita amici`}
      </Button>
      {open && (
        <Dialog title={t`Invita amici`} onClose={close}>
          <Button className="btn share-link" onClick={share}>
            {copied ? <Check size={18} /> : <Share2 size={18} />} {copied ? t`Link copiato` : t`Condividi tramite link`}
          </Button>
          <p className="or">{t`oppure`}</p>
          {teams && <p className="hint">{t`Nelle partite a coppie, «In squadra» mette l'amico nella tua squadra.`}</p>}
          {friends.length === 0 ? (
            <p className="muted">
              {t`Nessun amico da invitare.`} <Link to="/friends">{t`Aggiungi amici`}</Link>
            </p>
          ) : (
            <>
              <SearchField label={t`Cerca un amico`} value={query} onValueChange={changeQuery} />
              <ul ref={list} className="people room-invites" style={{ minHeight: search ? height : undefined }}>
                {found.length === 0 && <li className="muted">{t`Nessun amico trovato.`}</li>}
                {found.map((f) => {
                  const last = sent[f.id];
                  const just = last && now - last.at < REINVITE_MS;
                  const disabled = !invitable(f) || !!just;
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
                          {f.status === 'offline' && f.notifiable && <NotifiableTag />}
                        </span>
                      </span>
                      <span className="person-actions">
                        <Button
                          className="btn small primary"
                          disabled={disabled}
                          focusableWhenDisabled
                          aria-label={
                            last ? t`Invita di nuovo ${ph({ name: f.name })}` : t`Invita ${ph({ name: f.name })}`
                          }
                          onClick={() => invite(f.id, false)}
                        >
                          {just && !last.team ? (
                            done
                          ) : (
                            <>
                              <Send size={16} /> {last ? t`Invita di nuovo` : t`Invita`}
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
            </>
          )}
          {/* Always there, so screen readers announce the text when it appears. */}
          <span className="sr-only" role="status">
            {copied ? t`Link copiato` : friends.length > 0 && found.length === 0 && t`Nessun amico trovato.`}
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
            <Popover.Description>{t`Riceve l'invito con una notifica, anche ad app chiusa.`}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
