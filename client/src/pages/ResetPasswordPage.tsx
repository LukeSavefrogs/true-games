import { t } from '@lingui/core/macro';
import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { PasswordInput } from '../components/PasswordInput';
import { tError } from '../i18n';
import { resetPassword } from '../net/account';

/** Token of the emailed link: in the fragment, so it never reaches the server's logs. */
const readToken = () => (/^#[A-Za-z0-9_-]{43}$/.test(location.hash) ? location.hash.slice(1) : null);

/** Page opened from the password reset email: chooses a new password and logs in. */
export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [token] = useState(readToken);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (password !== repeat) return setError(t`Le due password non coincidono`);
    setBusy(true);
    setError(null);
    const res = await resetPassword(token, password);
    setBusy(false);
    if (!res.ok) return setError(tError(res));
    // Replacing the entry also drops the used token from the history.
    navigate('/account', { replace: true });
  }

  return (
    <>
      <h1 className="with-icon">
        <KeyRound size={30} /> {t`Nuova password`}
      </h1>
      {!token ? (
        <section className="card stack">
          <p>{t`Questo link non è valido. Aprilo di nuovo dall'email, oppure chiedine uno nuovo.`}</p>
          <Link className="btn" to="/account">
            {t`Vai all'accesso`}
          </Link>
        </section>
      ) : (
        <form className="card stack" onSubmit={submit}>
          <label htmlFor="reset-password">{t`Nuova password (almeno 8 caratteri)`}</label>
          <PasswordInput
            id="reset-password"
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <label htmlFor="reset-repeat">{t`Ripeti la password`}</label>
          <PasswordInput id="reset-repeat" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
          {error && <p className="error">{error}</p>}
          <button className="btn primary" disabled={busy || password.length < 8 || !repeat}>
            {t`Salva e accedi`}
          </button>
          <p className="muted">{t`Gli altri dispositivi collegati all'account verranno disconnessi.`}</p>
        </form>
      )}
    </>
  );
}
