import { Form } from '@base-ui/react/form';
import { t, plural, ph } from '@lingui/core/macro';
import { levelFor, type Account, type MissionStatus, type MsgParams, type PlayerStats } from '@veroplay/shared';
import { LogOut, MailCheck, MailWarning, Pencil, UserRound } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { SwitchTabs } from '../components/ui/SwitchTabs';
import { Window } from '../components/Dialog';
import { AudioSection } from '../components/AudioSettings';
import { PushSection } from '../components/PushSettings';
import { AvatarPicker } from '../components/AvatarPicker';
import { LanguageChoice } from '../components/LanguagePicker';
import { Missions } from '../components/Missions';
import { FavoriteGame, ProfileCard } from '../components/ProfileCard';
import { RewardPicker } from '../components/RewardPicker';
import { VisibilitySection } from '../components/VisibilitySettings';
import { PasswordInput } from '../components/PasswordInput';
import { formatDate, tError } from '../i18n';
import {
  changeUsername,
  currentAccount,
  forgotPassword,
  login,
  logout,
  register,
  resendConfirmation,
  useAccount,
} from '../net/account';
import { inviteOnboarding } from '../net/onboarding';
import { request, socket } from '../net/socket';
import { TextField } from '../components/ui/TextField';
import { Button } from '../components/ui/Button';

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
      <SwitchTabs
        label={t`Account`}
        tabs={[
          { value: 'login', label: t`Accedi` },
          { value: 'register', label: t`Registrati` },
        ]}
        value={tab === 'register' ? 'register' : 'login'}
        onChange={setTab}
      >
        {tab === 'login' ? (
          <LoginForm onForgot={() => setTab('forgot')} />
        ) : tab === 'forgot' ? (
          <ForgotForm onBack={() => setTab('login')} />
        ) : (
          <RegisterForm />
        )}
      </SwitchTabs>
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

  return (
    <div className="profile-page">
      <div className="profile-summary">
        <ProfileCard
          name={account.username}
          avatar={account.avatar}
          title={account.title}
          frame={account.frame}
          total={stats?.total ?? null}
          unranked={
            account.visibility === 'invisible'
              ? t`Profilo invisibile: non sei in classifica`
              : t`Gioca una partita online per entrare in classifica`
          }
          shareable={account.visibility === 'public'}
          invisible={account.visibility === 'invisible'}
          nameAction={
            <Button className="icon-btn" aria-label={t`Cambia nome utente`} onClick={() => setEditing(true)}>
              <Pencil size={16} />
            </Button>
          }
        />

        {!account.emailVerified && <EmailNotice />}

        <FavoriteGame perGame={stats?.perGame} />
      </div>
      <div className="profile-progress">
        <Missions missions={missions} onReload={() => void load()} />

        <AvatarPicker username={account.username} current={account.avatar} progress={stats?.progress ?? null} />

        <RewardPicker account={account} level={stats ? levelFor(stats.total.points) : null} />
      </div>
      <div className="profile-settings">
        <VisibilitySection account={account} />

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
        <Button className="btn danger" onClick={() => void logout()}>
          <LogOut size={18} /> {t`Esci dall'account`}
        </Button>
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

/** Modal to change the username; closes on save, Annulla, Esc or a tap outside. */
function RenameDialog({ current, onClose }: { current: string; onClose: () => void }) {
  const field = useRef<HTMLInputElement>(null);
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

  return (
    <Window label={t`Cambia nome utente`} initialFocus={field} onClose={onClose}>
      <Form className="stack" onSubmit={submit}>
        <h2>{t`Cambia nome utente`}</h2>
        <TextField
          label={t`Nuovo nome utente`}
          id="rename"
          autoComplete="username"
          autoCapitalize="none"
          maxLength={20}
          ref={field}
          value={username}
          onValueChange={setUsername}
        />
        {error && <p className="error">{error}</p>}
        <div className="row">
          <Button className="btn grow" onClick={onClose}>
            {t`Annulla`}
          </Button>
          <Button
            type="submit"
            className="btn primary grow"
            disabled={busy || !username.trim() || username.trim() === current}
          >
            {t`Salva`}
          </Button>
        </div>
      </Form>
    </Window>
  );
}

function useSubmit(action: () => Promise<{ ok: true } | { ok: false; error: string; params?: MsgParams }>) {
  const navigate = useNavigate();
  // The page that asked to sign in (e.g. a player's profile), to go back to it.
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await action();
    setBusy(false);
    if (res.ok) navigate(from ?? '/games');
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
    <Form className="card stack" onSubmit={submit}>
      <TextField
        label={t`Nome utente o email`}
        id="login"
        autoComplete="username"
        autoCapitalize="none"
        value={name}
        onValueChange={setName}
      />
      <TextField
        label={t`Password`}
        control={
          <PasswordInput id="password" autoComplete="current-password" value={password} onValueChange={setPassword} />
        }
      />
      <Button className="link-btn" onClick={onForgot}>
        {t`Password dimenticata?`}
      </Button>
      {error && <p className="error">{error}</p>}
      <Button type="submit" className="btn primary" disabled={busy || !name.trim() || !password}>
        {t`Accedi`}
      </Button>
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
    </Form>
  );
}

function RegisterForm() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit(async () => {
    const res = await register(username, email, password);
    const account = currentAccount();
    if (res.ok && account) inviteOnboarding(account);
    return res;
  });
  return (
    <Form className="card stack" onSubmit={submit}>
      <TextField
        label={t`Nome utente`}
        id="username"
        autoComplete="username"
        autoCapitalize="none"
        maxLength={20}
        value={username}
        onValueChange={setUsername}
      />
      <TextField label={t`Email`} id="email" type="email" autoComplete="email" value={email} onValueChange={setEmail} />
      <TextField
        label={t`Password (almeno 8 caratteri)`}
        control={
          <PasswordInput id="new-password" autoComplete="new-password" value={password} onValueChange={setPassword} />
        }
      />
      {error && <p className="error">{error}</p>}
      <Button
        type="submit"
        className="btn primary"
        disabled={busy || !username.trim() || !email.trim() || password.length < 8}
      >
        {t`Crea account`}
      </Button>
      <p className="muted">{t`I punti già fatti su questo dispositivo passano al tuo account.`}</p>
    </Form>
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
        <Button className="btn" onClick={onBack}>
          {t`Torna all'accesso`}
        </Button>
      </section>
    );
  }

  return (
    <Form className="card stack" onSubmit={submit}>
      <h2>{t`Password dimenticata`}</h2>
      <p className="muted">{t`Scrivi il tuo nome utente o l'email dell'account: ti mandiamo un link per scegliere una nuova password.`}</p>
      <TextField
        label={t`Nome utente o email`}
        id="forgot-login"
        autoComplete="username"
        autoCapitalize="none"
        autoFocus
        value={name}
        onValueChange={setName}
      />
      {error && <p className="error">{error}</p>}
      <div className="row">
        <Button className="btn grow" onClick={onBack}>
          {t`Annulla`}
        </Button>
        <Button type="submit" className="btn primary grow" disabled={busy || !name.trim()}>
          {t`Invia il link`}
        </Button>
      </div>
    </Form>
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
        <Button className="btn small" disabled={state === 'busy'} onClick={() => void resend()}>
          {t`Invia di nuovo il link`}
        </Button>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
