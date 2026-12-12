import { LogOut, Pencil, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { PasswordInput } from '../components/PasswordInput';
import { changeUsername, login, logout, register, useAccount } from '../net/account';

type Tab = 'login' | 'register';

export function AccountPage() {
  const account = useAccount();
  const [tab, setTab] = useState<Tab>('login');

  if (account === undefined) return <p className="muted">Caricamento…</p>;

  if (account) {
    return (
      <>
        <h1 className="with-icon">
          <UserRound size={30} /> Il tuo account
        </h1>
        <div className="card stack">
          <p>
            Nome utente: <strong>{account.username}</strong>
            <br />
            Email: <strong>{account.email}</strong>
          </p>
          <p className="muted">Accedi con lo stesso account su altri dispositivi per ritrovare i tuoi punti.</p>
          <RenameForm current={account.username} />
          <button className="btn with-icon" onClick={() => void logout()}>
            <LogOut size={18} /> Esci
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="with-icon">
        <UserRound size={30} /> Account
      </h1>
      <p className="muted">
        L'account è facoltativo: puoi giocare anche come ospite. Serve per ritrovare i tuoi punti su altri dispositivi.
      </p>
      <div className="segmented">
        <button className={tab === 'login' ? 'active' : ''} onClick={() => setTab('login')}>Accedi</button>
        <button className={tab === 'register' ? 'active' : ''} onClick={() => setTab('register')}>Registrati</button>
      </div>
      {tab === 'login' ? <LoginForm /> : <RegisterForm />}
    </>
  );
}

function RenameForm({ current }: { current: string }) {
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await changeUsername(username);
    setBusy(false);
    if (res.ok) setOpen(false);
    else setError(res.error);
  }

  if (!open) {
    return (
      <button
        className="btn with-icon"
        onClick={() => {
          setUsername(current);
          setError(null);
          setOpen(true);
        }}
      >
        <Pencil size={18} /> Cambia nome utente
      </button>
    );
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label htmlFor="rename">Nuovo nome utente</label>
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
        <button type="button" className="btn" onClick={() => setOpen(false)}>Annulla</button>
        <button className="btn primary" disabled={busy || !username.trim() || username.trim() === current}>Salva</button>
      </div>
    </form>
  );
}

function useSubmit(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await action();
    setBusy(false);
    if (res.ok) navigate('/');
    else setError(res.error);
  }
  return { busy, error, submit };
}

function LoginForm() {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useSubmit(() => login(name, password));
  return (
    <form className="card stack" onSubmit={submit}>
      <label htmlFor="login">Nome utente o email</label>
      <input id="login" autoComplete="username" autoCapitalize="none" value={name} onChange={(e) => setName(e.target.value)} />
      <label htmlFor="password">Password</label>
      <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy || !name.trim() || !password}>Accedi</button>
      <p className="muted">I punti fatti come ospite su questo dispositivo restano all'ospite.</p>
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
      <label htmlFor="username">Nome utente</label>
      <input
        id="username"
        autoComplete="username"
        autoCapitalize="none"
        maxLength={20}
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="new-password">Password (almeno 8 caratteri)</label>
      <PasswordInput
        id="new-password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy || !username.trim() || !email.trim() || password.length < 8}>
        Crea account
      </button>
      <p className="muted">I punti già fatti su questo dispositivo passano al tuo account.</p>
    </form>
  );
}
