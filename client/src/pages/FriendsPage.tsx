import { t, ph } from '@lingui/core/macro';
import type { Friend, UserCard, UserHit } from '@veroplay/shared';
import { Check, Search, Swords, UserCheck, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../components/Avatar';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ChallengeDialog } from '../components/ChallengeDialog';
import { LevelBadge } from '../components/Level';
import { byPresence, invitable, PresenceTag } from '../components/PresenceTag';
import { PushBanner } from '../components/PushBanner';
import { tError } from '../i18n';
import { useAccount } from '../net/account';
import { answerFriend, askFriend, removeFriend, searchUsers, useFriends } from '../net/friends';
import { profilePath } from '../net/profile';
import { TextField } from '../components/ui/TextField';
import { Button } from '../components/ui/Button';

/** A player in a list: avatar, name, and actions on the right. */
function Person({ user, children, extra }: { user: UserCard; children?: ReactNode; extra?: ReactNode }) {
  return (
    <li className="person">
      <Avatar id={user.avatar} name={user.name} size={36} />
      <span className="person-main">
        <Link to={profilePath(user.name)} className="person-name">
          {user.name}
        </Link>
        {extra}
      </span>
      <span className="person-actions">{children}</span>
    </li>
  );
}

/** Why a friend can't be invited now. */
const whyNot = ({ status }: Friend) =>
  status === 'playing' ? t`Sta già giocando` : status === 'unavailable' ? t`Non disponibile` : t`Non è online`;

export function FriendsPage() {
  const account = useAccount();
  const { view } = useFriends();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<UserHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<Friend | null>(null);
  const [removing, setRemoving] = useState<Friend | null>(null);

  // Searches while typing, after a short pause.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setHits(null);
    let alive = true;
    const timer = setTimeout(async () => {
      const res = await searchUsers(q);
      if (!alive) return;
      setHits(res.ok ? res.users : []);
      setError(res.ok ? null : tError(res));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, view]);

  if (account === undefined) return null;
  if (account === null) {
    return (
      <div className="form-page">
        <h1 className="with-icon">
          <Users size={30} /> {t`Amici`}
        </h1>
        <div className="card stack center">
          <p>{t`Con un account puoi aggiungere amici, vedere quando sono online e sfidarli.`}</p>
          <Link to="/account" className="btn primary">{t`Accedi o registrati`}</Link>
        </div>
      </div>
    );
  }

  const run = async (action: Promise<string | null>) => setError(await action);
  const friends = [...(view?.friends ?? [])].sort(byPresence);
  const online = friends.filter((f) => f.status !== 'offline' && f.status !== 'unavailable').length;

  const hitAction = (u: UserHit) => {
    switch (u.relation) {
      case 'friend':
        return (
          <span className="muted with-icon">
            <UserCheck size={16} /> {t`Amici`}
          </span>
        );
      case 'sent':
        return <span className="muted">{t`Richiesta inviata`}</span>;
      case 'received':
        return (
          <Button className="btn small primary" onClick={() => run(answerFriend(u.id, true))}>
            <Check size={16} /> {t`Accetta`}
          </Button>
        );
      default:
        return (
          <Button className="btn small" onClick={() => run(askFriend(u.id))}>
            <UserPlus size={16} /> {t`Aggiungi`}
          </Button>
        );
    }
  };

  return (
    <div className="friends-page">
      <h1 className="with-icon">
        <Users size={30} /> {t`Amici`}
      </h1>
      <PushBanner />

      <section className="card stack">
        <TextField
          label={
            <>
              <Search size={18} /> {t`Cerca un giocatore per nickname`}
            </>
          }
          labelClassName="with-icon"
          type="search"
          autoComplete="off"
          maxLength={20}
          placeholder={t`Nickname`}
          value={query}
          onValueChange={setQuery}
        />
        {hits && hits.length === 0 && <p className="muted">{t`Nessun giocatore trovato.`}</p>}
        {hits && hits.length > 0 && (
          <ul className="people">
            {hits.map((u) => (
              <Person key={u.id} user={u}>
                {hitAction(u)}
              </Person>
            ))}
          </ul>
        )}
      </section>
      {error && <p className="error">{error}</p>}

      {view && view.incoming.length > 0 && (
        <section>
          <h2>{t`Richieste ricevute`}</h2>
          <ul className="people">
            {view.incoming.map((u) => (
              <Person key={u.id} user={u}>
                <Button className="btn small primary" onClick={() => run(answerFriend(u.id, true))}>
                  <Check size={16} /> {t`Accetta`}
                </Button>
                <Button
                  className="btn small"
                  onClick={() => run(answerFriend(u.id, false))}
                  aria-label={t`Rifiuta ${ph({ name: u.name })}`}
                >
                  <X size={16} /> <span className="action-label">{t`Rifiuta`}</span>
                </Button>
              </Person>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>
          {t`I tuoi amici`}{' '}
          {friends.length > 0 && (
            <small className="muted">{t`${ph({ online })} online su ${ph({ total: friends.length })}`}</small>
          )}
        </h2>
        {view && friends.length === 0 && (
          <p className="muted">{t`Non hai ancora amici: cercali per nickname qui sopra.`}</p>
        )}
        <ul className="people">
          {friends.map((f) => (
            <Person
              key={f.id}
              user={f}
              extra={
                <span className="person-meta">
                  <PresenceTag status={f.status} /> <LevelBadge level={f.level} />
                </span>
              }
            >
              <Button
                className="btn small primary"
                disabled={!invitable(f)}
                title={invitable(f) ? undefined : whyNot(f)}
                onClick={() => setChallenge(f)}
              >
                <Swords size={16} /> {t`Invita / Sfida`}
              </Button>
              <Button
                className="icon-btn"
                title={t`Rimuovi dagli amici`}
                aria-label={t`Rimuovi ${ph({ name: f.name })} dagli amici`}
                onClick={() => setRemoving(f)}
              >
                <UserMinus size={18} />
              </Button>
            </Person>
          ))}
        </ul>
      </section>

      {view && view.outgoing.length > 0 && (
        <section>
          <h2>{t`Richieste inviate`}</h2>
          <ul className="people">
            {view.outgoing.map((u) => (
              <Person key={u.id} user={u}>
                <Button className="btn small" onClick={() => run(removeFriend(u.id))}>
                  <X size={16} /> {t`Annulla`}
                </Button>
              </Person>
            ))}
          </ul>
        </section>
      )}

      {challenge && <ChallengeDialog friend={challenge} you={account.username} onClose={() => setChallenge(null)} />}
      {removing && (
        <ConfirmDialog
          question={t`Vuoi rimuovere ${ph({ name: removing.name })} dagli amici?`}
          yes={t`Rimuovi`}
          onYes={() => {
            setRemoving(null);
            void run(removeFriend(removing.id));
          }}
          onNo={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
