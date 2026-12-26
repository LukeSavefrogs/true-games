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
import { useSignInConfirm } from '../components/SignInConfirm';
import { UnavailableSwitch } from '../components/UnavailableSwitch';
import { VisibilitySection } from '../components/VisibilitySettings';
import { PasswordInput } from '../components/PasswordInput';
import { formatDate, tError } from '../i18n';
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
import { TextField } from '../components/ui/TextField';
import { Button } from '../components/ui/Button';

type Tab = 'login' | 'register' | 'forgot';

export function AccountPage() {
  const account = useAccount();
  const [tab, setTab] = useState<Tab>('login');

  if (account === undefined) return <p className="muted">{t`Loading…`}</p>;

  if (account) return <Profile account={account} />;

  return (
    <div className="form-page">
      <h1 className="with-icon">
        <UserRound size={30} /> {t`Account`}
      </h1>
      <p className="muted">
        {t`An account is optional: you can also play as a guest. It lets you keep your points on other devices.`}
      </p>
      <SwitchTabs
        label={t`Account`}
        tabs={[
          { value: 'login', label: t`Log in` },
          { value: 'register', label: t`Sign up` },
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
              ? t`Invisible profile: you're not in the leaderboard`
              : t`Play an online game to join the leaderboard`
          }
          shareable={account.visibility === 'public'}
          invisible={account.visibility === 'invisible'}
          nameAction={
            <Button className="icon-btn" aria-label={t`Change username`} onClick={() => setEditing(true)}>
              <Pencil size={16} />
            </Button>
          }
        />

        <UnavailableSwitch />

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
          {t`${ph({ email: account.email })} · on TRUESAVE since ${ph({ date: formatDate(account.createdAt) })}`}
          {account.emailVerified && (
            <span className="email-verified" title={t`Email confirmed`} aria-label={t`Email confirmed`}>
              <MailCheck size={14} />
            </span>
          )}
        </p>
        {editing && <RenameDialog current={account.username} onClose={() => setEditing(false)} />}
        <Button className="btn danger" onClick={() => void logout()}>
          <LogOut size={18} /> {t`Log out`}
        </Button>
      </div>
    </div>
  );
}

/** Language choice: saved on the account, or in this browser for guests. */
function LanguageSection() {
  return (
    <section className="card stack">
      <h2>{t`Language`}</h2>
      <LanguageChoice />
    </section>
  );
}

/** Modal to change the username; closes on save, Cancel, Esc or a tap outside. */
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
    <Window label={t`Change username`} initialFocus={field} onClose={onClose}>
      <Form className="stack" onSubmit={submit}>
        <h2>{t`Change username`}</h2>
        <TextField
          label={t`New username`}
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
            {t`Cancel`}
          </Button>
          <Button
            type="submit"
            className="btn primary grow"
            disabled={busy || !username.trim() || username.trim() === current}
          >
            {t`Save`}
          </Button>
        </div>
      </Form>
    </Window>
  );
}

/** `ask` may hold the submission back until the player confirms it. */
function useSubmit(
  action: () => Promise<{ ok: true } | { ok: false; error: string; params?: MsgParams }>,
  ask: (run: () => void) => void = (run) => run(),
) {
  const navigate = useNavigate();
  // The page that asked to sign in (e.g. a player's profile), to go back to it.
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  function submit(e: FormEvent) {
    e.preventDefault();
    ask(() => void send());
  }
  async function send() {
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
  const { ask, dialog } = useSignInConfirm();
  const { busy, error, submit } = useSubmit(() => login(name, password), ask);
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
        label={t`Username or email`}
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
        {t`Forgot your password?`}
      </Button>
      {error && <p className="error">{error}</p>}
      <Button type="submit" className="btn primary" disabled={busy || !name.trim() || !password}>
        {t`Log in`}
      </Button>
      {guestGames > 0 ? (
        <p className="notice">
          {plural(guestGames, {
            one: 'You played # game as a guest on this device: it will not be transferred if you log in to an existing account. To keep it, sign up.',
            other:
              'You played # games as a guest on this device: they will not be transferred if you log in to an existing account. To keep them, sign up.',
          })}
        </p>
      ) : (
        <p className="muted">{t`Points scored as a guest on this device stay with the guest.`}</p>
      )}
      {dialog}
    </Form>
  );
}

function RegisterForm() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit(() => register(username, email, password));
  return (
    <Form className="card stack" onSubmit={submit}>
      <TextField
        label={t`Username`}
        id="username"
        autoComplete="username"
        autoCapitalize="none"
        maxLength={20}
        value={username}
        onValueChange={setUsername}
      />
      <TextField label={t`Email`} id="email" type="email" autoComplete="email" value={email} onValueChange={setEmail} />
      <TextField
        label={t`Password (at least 8 characters)`}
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
        {t`Create account`}
      </Button>
      <p className="muted">{t`Points already scored on this device move to your account.`}</p>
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
        <h2>{t`Check your email`}</h2>
        <p>
          {t`If an account with this username or email exists, we sent it a link to choose a new password. It is valid for 30 minutes: if you can't find it, check your spam folder too.`}
        </p>
        <Button className="btn" onClick={onBack}>
          {t`Back to log in`}
        </Button>
      </section>
    );
  }

  return (
    <Form className="card stack" onSubmit={submit}>
      <h2>{t`Forgot password`}</h2>
      <p className="muted">{t`Enter your username or the account's email: we'll send you a link to choose a new password.`}</p>
      <TextField
        label={t`Username or email`}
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
          {t`Cancel`}
        </Button>
        <Button type="submit" className="btn primary grow" disabled={busy || !name.trim()}>
          {t`Send the link`}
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
        <MailWarning size={18} /> <b>{t`Email to confirm`}</b>
      </p>
      <p>{t`Open the link we sent you when you signed up: it makes sure you can recover your password if you forget it.`}</p>
      {state === 'sent' ? (
        <p className="muted">{t`We sent you a new link: check your spam folder too.`}</p>
      ) : (
        <Button className="btn small" disabled={state === 'busy'} onClick={() => void resend()}>
          {t`Send the link again`}
        </Button>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
