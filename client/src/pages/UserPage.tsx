import { ph, t } from '@lingui/core/macro';
import type { Account, PublicProfile } from '@veroplay/shared';
import { Check, Pencil, UserCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import Compass from '~icons/noto/compass';
import Locked from '~icons/noto/locked';
import { BackButton, ErrorState, GamesLink } from '../components/ErrorState';
import { GameStats } from '../components/GameStats';
import { PresenceTag } from '../components/PresenceTag';
import { FavoriteGame, ProfileCard } from '../components/ProfileCard';
import { RetryError } from '../components/RetryError';
import { formatDate, tError } from '../i18n';
import { useAccount } from '../net/account';
import { answerFriend, askFriend, removeFriend, useFriends } from '../net/friends';
import { loadProfile, profilePath } from '../net/profile';
import { Button } from '../components/ui/Button';

/** Public page of an account: anyone with the link sees it, guests too. */
export function UserPage() {
  const { username = '' } = useParams();
  // A new player starts from scratch, without the previous one's data.
  return <Profile key={username.toLowerCase()} username={username} />;
}

function Profile({ username }: { username: string }) {
  const account = useAccount();
  // undefined while loading, null if nobody has this username or it is hidden.
  const [profile, setProfile] = useState<PublicProfile | null>();
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` loads again
  useEffect(() => {
    let alive = true;
    void loadProfile(username).then((res) => {
      if (!alive) return;
      setError(res.ok ? null : tError(res));
      if (!res.ok) return;
      setHidden(res.hidden ?? false);
      setProfile(res.profile);
    });
    return () => {
      alive = false;
    };
  }, [username, attempt]);

  if (error) return <RetryError error={error} onRetry={() => setAttempt((n) => n + 1)} />;
  if (profile === undefined) return <p className="muted">{t`Caricamento…`}</p>;
  if (profile === null && hidden) {
    return (
      <ErrorState
        icon={<Locked />}
        title={t`Profilo nascosto`}
        message={t`Questo giocatore ha scelto di non mostrare il suo profilo.`}
      >
        <GamesLink />
        <BackButton />
      </ErrorState>
    );
  }
  if (profile === null) {
    return (
      <ErrorState
        icon={<Compass />}
        title={t`Giocatore non trovato`}
        message={t`Il link potrebbe essere sbagliato, o il giocatore ha cambiato nome utente.`}
      >
        <GamesLink />
        <BackButton />
      </ErrorState>
    );
  }

  // Yours, seen by you alone if it isn't public.
  const mine = isAccount(account, profile);
  const secret = mine && account?.visibility !== 'public';
  const invisible = mine && account?.visibility === 'invisible';

  return (
    <div className="profile-page">
      <div className="profile-summary">
        <ProfileCard
          name={profile.name}
          avatar={profile.avatar}
          title={profile.title}
          frame={profile.frame}
          total={profile.total}
          unranked={invisible ? t`Profilo invisibile: non sei in classifica` : t`Non ancora in classifica`}
          shareable={!secret}
          invisible={invisible}
        >
          <FriendActions user={profile} />
        </ProfileCard>
        {secret && <p className="notice">{t`Solo tu vedi questa pagina: il tuo profilo non è pubblico.`}</p>}
        <FavoriteGame perGame={profile.perGame} />
        <p className="hint profile-meta">{t`Su TRUESAVE dal ${ph({ date: formatDate(profile.createdAt) })}`}</p>
      </div>
      <div className="profile-progress">
        <section className="card stack">
          <h2>{t`Per gioco`}</h2>
          {profile.perGame.length > 0 ? (
            <GameStats perGame={profile.perGame} />
          ) : (
            <p className="muted">{t`Nessuna partita online ancora.`}</p>
          )}
        </section>
      </div>
    </div>
  );
}

/** Whether the page is of the logged-in account. */
const isAccount = (account: Account | null | undefined, user: PublicProfile) =>
  account?.username.toLowerCase() === user.name.toLowerCase();

/** What you can do with this player: it follows your friends list, which updates in real time. */
function FriendActions({ user }: { user: PublicProfile }) {
  const account = useAccount();
  const { view } = useFriends();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (account === undefined) return null;
  if (account === null) {
    return (
      <Link to="/account" state={{ from: profilePath(user.name) }} className="btn small primary">
        <UserPlus size={16} /> {t`Accedi per aggiungere agli amici`}
      </Link>
    );
  }
  if (isAccount(account, user)) {
    return (
      <Link to="/account" className="btn small">
        <Pencil size={16} /> {t`Modifica profilo`}
      </Link>
    );
  }
  // The friends list is still loading.
  if (!view) return null;

  const run = async (action: Promise<string | null>) => {
    setBusy(true);
    setError(await action);
    setBusy(false);
  };
  const friend = view.friends.find((f) => f.id === user.id);
  const among = (list: { id: string }[]) => list.some((u) => u.id === user.id);

  return (
    <>
      {friend ? (
        <>
          <span className="muted with-icon">
            <UserCheck size={16} /> {t`Amici`}
          </span>
          <PresenceTag status={friend.status} />
        </>
      ) : among(view.incoming) ? (
        <>
          <Button className="btn small primary" disabled={busy} onClick={() => run(answerFriend(user.id, true))}>
            <Check size={16} /> {t`Accetta richiesta`}
          </Button>
          <Button className="btn small" disabled={busy} onClick={() => run(answerFriend(user.id, false))}>
            <X size={16} /> {t`Rifiuta`}
          </Button>
        </>
      ) : among(view.outgoing) ? (
        <>
          <span className="muted">{t`Richiesta inviata`}</span>
          <Button className="btn small" disabled={busy} onClick={() => run(removeFriend(user.id))}>
            <X size={16} /> {t`Annulla`}
          </Button>
        </>
      ) : (
        <Button className="btn small primary" disabled={busy} onClick={() => run(askFriend(user.id))}>
          <UserPlus size={16} /> {t`Aggiungi agli amici`}
        </Button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
