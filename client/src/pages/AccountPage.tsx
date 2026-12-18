import { t, plural, ph } from '@lingui/core/macro';
import { levelFor, type Account, type MissionStatus, type MsgParams, type PlayerStats } from '@veroplay/shared';
import { LogOut, MailCheck, MailWarning, Pencil, Trophy, UserRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Avatar } from '../components/Avatar';
import { AudioSection } from '../components/AudioSettings';
import { PushSection } from '../components/PushSettings';
import { AvatarPicker } from '../components/AvatarPicker';
import { LanguageChoice } from '../components/LanguagePicker';
import { LevelBar } from '../components/Level';
import { Missions } from '../components/Missions';
import { PlayerTitle } from '../components/PlayerTitle';
import { RewardPicker } from '../components/RewardPicker';
import { PasswordInput } from '../components/PasswordInput';
import { findGame } from '../games';
import { locale, tError, tr } from '../i18n';
import {
  changeUsername,
  forgotPassword,
  login,
  logout,
  register,
  resendConfirmation,
  useAccount,
} from '../net/account';
import { request, socket } from '../net/socket';

type Tab = 'login' | 'register' | 'forgot';

export function AccountPage() {
  const account = useAccount();
  const [tab, setTab] = useState<Tab>('login');

  if (account === undefined) return <p className="muted">{t`Caricamento…`}</p>;

  if (account) return <Profile account={account} />;

  return (
    <div className="form-page">
      <h1 className="with-icon">
        <UserRound size={30} /> {t`Account`}
      </h1>
      <p className="muted">
        {t`L'account è facoltativo: puoi giocare anche come ospite. Serve per ritrovare i tuoi punti su altri dispositivi.`}
      </p>
      <div className="segmented">
        <button className={tab !== 'register' ? 'active' : ''} onClick={() => setTab('login')}>
          {t`Accedi`}
        </button>
        <button className={tab === 'register' ? 'active' : ''} onClick={() => setTab('register')}>
          {t`Registrati`}
        </button>
      </div>
      {tab === 'login' ? (
        <LoginForm onForgot={() => setTab('forgot')} />
      ) : tab === 'forgot' ? (
        <ForgotForm onBack={() => setTab('login')} />
      ) : (
        <RegisterForm />
      )}
      <LanguageSection />
      <AudioSection />
    </div>
  );
}

function Profile({ account }: { account: Account }) {
  const [editing, setEditing] = useState(false);
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [missions, setMissions] = useState<MissionStatus[] | null>(null);
  const alive = useRef(true);

  // Missions first: opening them can complete some, which changes the points.
  const load = useCallback(async () => {
    const res = await request((s) => s.emitWithAck('missions:me'));
    if (alive.current && res.ok) setMissions(res.missions);
    const stats = await request((s) => s.emitWithAck('stats:me'));
    if (alive.current && stats.ok) setStats(stats.stats);
  }, []);

  useEffect(() => {
    alive.current = true;
    void load();
    // Live progress: a game finished on any device of the player.
    const changed = () => void load();
    socket.on('missions:changed', changed);
    return () => {
      alive.current = false;
      socket.off('missions:changed', changed);
    };
  }, [load]);

  const total = stats?.total;
  const games = total ? total.wins + total.draws + total.losses : 0;
  // Favorite game: the one with the most points (perGame is sorted by points).
  const favorite = stats?.perGame[0];
  const favoriteUi = favorite ? findGame(favorite.gameId) : undefined;

  return (
    <div className="profile-page">
      <div className="profile-summary">
        <section className="card profile-card">
          <div className="profile-cover" />
          <div className="profile-head">
            <Avatar id={account.avatar} name={account.username} size={88} frame={account.frame} />
            <h1 className="profile-name">
              {account.username}
              <button className="icon-btn" aria-label={t`Cambia nome utente`} onClick={() => setEditing(true)}>
                <Pencil size={16} />
              </button>
            </h1>
            <PlayerTitle id={account.title} className="profile-title" />
            <p className="muted">
              {!stats
                ? '\u00a0'
                : total?.rank
                  ? t`#${ph({ rank: total.rank })} in classifica · ${plural(total.points, { one: '# punto', other: '# punti' })}`
                  : t`Gioca una partita online per entrare in classifica`}
            </p>
            {stats && <LevelBar points={total?.points ?? 0} />}
          </div>
          <div className="profile-stats">
            <div>
              <b>{stats ? games : '–'}</b>
              <small>{t`partite`}</small>
            </div>
            <div>
              <b>{total ? total.wins : '–'}</b>
              <small>{t`vittorie`}</small>
            </div>
            <div>
              <b>{total && games > 0 ? `${Math.round((total.wins / games) * 100)}%` : '–'}</b>
              <small>{t`vinte`}</small>
            </div>
          </div>
        </section>

        {!account.emailVerified && <EmailNotice />}

        {favorite && (
          <section className="card profile-favorite">
            {favoriteUi ? <favoriteUi.icon size={28} /> : <Trophy size={28} />}
            <div>
              <small className="muted">{t`Gioco preferito`}</small>
              <b>{favoriteUi ? tr(favoriteUi.name) : favorite.gameId}</b>
            </div>
            <b className="profile-favorite-points">{favorite.points} pt</b>
          </section>
        )}
      </div>
      <div className="profile-progress">
        <Missions missions={missions} onReload={() => void load()} />

        <AvatarPicker username={account.username} current={account.avatar} progress={stats?.progress ?? null} />

        <RewardPicker account={account} level={stats ? levelFor(stats.total.points) : null} />
      </div>
      <div className="profile-settings">
        <LanguageSection />

        <AudioSection />

        <PushSection />

        <p className="hint profile-meta">
          {t`${ph({ email: account.email })} · su TRUESAVE dal ${ph({ date: formatDate(account.createdAt) })}`}
          {account.emailVerified && (
            <span className="email-verified" title={t`Email confermata`} aria-label={t`Email confermata`}>
              <MailCheck size={14} />
            </span>
          )}
        </p>
        {editing && <RenameDialog current={account.username} onClose={() => setEditing(false)} />}
        <button className="btn danger" onClick={() => void logout()}>
          <LogOut size={18} /> {t`Esci dall'account`}
        </button>
      </div>
    </div>
  );
}

/** Language choice: saved on the account, or in this browser for guests. */
function LanguageSection() {
  return (
    <section className="card stack">
      <h2>{t`Lingua`}</h2>
      <LanguageChoice />
    </section>
  );
}

/** `YYYY-MM-DD HH:MM:SS` UTC -> "13 dicembre 2026". */
function formatDate(utc: string) {
  return new Date(`${utc.replace(' ', 'T')}Z`).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Modal to change the username; closes on save, Annulla, Esc or a tap outside. */
function RenameDialog({ current, onClose }: { current: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [username, setUsername] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await changeUsername(username);
    setBusy(false);
    if (res.ok) onClose();
    else setError(tError(res));
  }

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <form className="stack" onSubmit={submit}>
        <h2>{t`Cambia nome utente`}</h2>
        <label htmlFor="rename">{t`Nuovo nome utente`}</label>
        <input
          id="rename"
          autoComplete="username"
          autoCapitalize="none"
          maxLength={20}
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button type="button" className="btn grow" onClick={onClose}>
            {t`Annulla`}
          </button>
          <button className="btn primary grow" disabled={busy || !username.trim() || username.trim() === current}>
            {t`Salva`}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function useSubmit(action: () => Promise<{ ok: true } | { ok: false; error: string; params?: MsgParams }>) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await action();
    setBusy(false);
    if (res.ok) navigate('/games');
    else setError(tError(res));
  }
  return { busy, error, submit };
}

function LoginForm({ onForgot }: { onForgot: () => void }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit(() => login(name, password));
  const [guestGames, setGuestGames] = useState(0);

  useEffect(() => {
    let alive = true;
    void request((s) => s.emitWithAck('stats:me')).then((res) => {
      if (alive && res.ok) setGuestGames(res.stats.total.wins + res.stats.total.draws + res.stats.total.losses);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <form className="card stack" onSubmit={submit}>
      <label htmlFor="login">{t`Nome utente o email`}</label>
      <input
        id="login"
        autoComplete="username"
        autoCapitalize="none"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <label htmlFor="password">{t`Password`}</label>
      <PasswordInput
        id="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button type="button" className="link-btn" onClick={onForgot}>
        {t`Password dimenticata?`}
      </button>
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy || !name.trim() || !password}>
        {t`Accedi`}
      </button>
      {guestGames > 0 ? (
        <p className="notice">
          {plural(guestGames, {
            one: `Hai giocato # partita come ospite su questo dispositivo: accedendo a un account esistente non verrà trasferita. Per tenerla, registrati.`,
            other: `Hai giocato # partite come ospite su questo dispositivo: accedendo a un account esistente non verranno trasferite. Per tenerle, registrati.`,
          })}
        </p>
      ) : (
        <p className="muted">{t`I punti fatti come ospite su questo dispositivo restano all'ospite.`}</p>
      )}
    </form>
  );
}

function RegisterForm() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit(() => register(username, email, password));
  return (
    <form className="card stack" onSubmit={submit}>
      <label htmlFor="username">{t`Nome utente`}</label>
      <input
        id="username"
        autoComplete="username"
        autoCapitalize="none"
        maxLength={20}
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <label htmlFor="email">{t`Email`}</label>
      <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="new-password">{t`Password (almeno 8 caratteri)`}</label>
      <PasswordInput
        id="new-password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy || !username.trim() || !email.trim() || password.length < 8}>
        {t`Crea account`}
      </button>
      <p className="muted">{t`I punti già fatti su questo dispositivo passano al tuo account.`}</p>
    </form>
  );
}

/** Asks for an email with a link to choose a new password. */
function ForgotForm({ onBack }: { onBack: () => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await forgotPassword(name.trim());
    setBusy(false);
    if (res.ok) setSent(true);
    else setError(tError(res));
  }

  if (sent) {
    return (
      <section className="card stack">
        <h2>{t`Controlla la tua email`}</h2>
        <p>
          {t`Se esiste un account con questo nome utente o email, ti abbiamo mandato un link per scegliere una nuova password. Vale 30 minuti: se non lo trovi, guarda anche nello spam.`}
        </p>
        <button className="btn" onClick={onBack}>
          {t`Torna all'accesso`}
        </button>
      </section>
    );
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{t`Password dimenticata`}</h2>
      <p className="muted">{t`Scrivi il tuo nome utente o l'email dell'account: ti mandiamo un link per scegliere una nuova password.`}</p>
      <label htmlFor="forgot-login">{t`Nome utente o email`}</label>
      <input
        id="forgot-login"
        autoComplete="username"
        autoCapitalize="none"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn grow" onClick={onBack}>
          {t`Annulla`}
        </button>
        <button className="btn primary grow" disabled={busy || !name.trim()}>
          {t`Invia il link`}
        </button>
      </div>
    </form>
  );
}

/** Reminder to confirm the email, with a button to send the link again. */
function EmailNotice() {
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setState('busy');
    setError(null);
    const res = await resendConfirmation();
    setState(res.ok ? 'sent' : 'idle');
    if (!res.ok) setError(tError(res));
  }

  return (
    <section className="notice stack email-notice">
      <p className="with-icon">
        <MailWarning size={18} /> <b>{t`Email da confermare`}</b>
      </p>
      <p>{t`Apri il link che ti abbiamo mandato alla registrazione: serve a essere sicuri di poter recuperare la password se la dimentichi.`}</p>
      {state === 'sent' ? (
        <p className="muted">{t`Ti abbiamo mandato un nuovo link: controlla anche nello spam.`}</p>
      ) : (
        <button className="btn small" disabled={state === 'busy'} onClick={() => void resend()}>
          {t`Invia di nuovo il link`}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
