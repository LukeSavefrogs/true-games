import { Form } from '@base-ui/react/form';
import { t } from '@lingui/core/macro';
import { KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { PasswordInput } from '../components/PasswordInput';
import { tError } from '../i18n';
import { checkResetToken, resetPassword } from '../net/account';
import { TextField } from '../components/ui/TextField';
import { Button } from '../components/ui/Button';

/** Page opened from the password reset email: chooses a new password and logs in. */
export function ResetPasswordPage() {
  const navigate = useNavigate();
  // Token of the emailed link: in the fragment, so it never reaches the server's logs.
  const { hash } = useLocation();
  const token = /^#[A-Za-z0-9_-]{43}$/.test(hash) ? hash.slice(1) : null;
  // Checked when the page opens: a used or expired link says so at once.
  const [valid, setValid] = useState<boolean | null>(null);
  useEffect(() => {
    if (!token) return;
    let alive = true;
    setValid(null);
    void checkResetToken(token).then((v) => {
      // Unreachable server: show the form, saving will tell.
      if (alive) setValid(v ?? true);
    });
    return () => {
      alive = false;
    };
  }, [token]);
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
    <div className="form-page">
      <h1 className="with-icon">
        <KeyRound size={30} /> {t`Nuova password`}
      </h1>
      {token && valid === null ? (
        <p className="muted">{t`Controllo il link…`}</p>
      ) : !token || !valid ? (
        <section className="card stack">
          <p>
            {token
              ? t`Questo link è scaduto o è già stato usato. Chiedine uno nuovo da "Password dimenticata?".`
              : t`Questo link non è valido. Aprilo di nuovo dall'email, oppure chiedine uno nuovo.`}
          </p>
          <Link className="btn" to="/account">
            {t`Vai all'accesso`}
          </Link>
        </section>
      ) : (
        <Form className="card stack" onSubmit={submit}>
          <TextField
            label={t`Nuova password (almeno 8 caratteri)`}
            control={
              <PasswordInput
                id="reset-password"
                autoComplete="new-password"
                autoFocus
                value={password}
                onValueChange={setPassword}
              />
            }
          />
          <TextField
            label={t`Ripeti la password`}
            control={
              <PasswordInput id="reset-repeat" autoComplete="new-password" value={repeat} onValueChange={setRepeat} />
            }
          />
          {error && <p className="error">{error}</p>}
          <Button type="submit" className="btn primary" disabled={busy || password.length < 8 || !repeat}>
            {t`Salva e accedi`}
          </Button>
          <p className="muted">{t`Gli altri dispositivi collegati all'account verranno disconnessi.`}</p>
        </Form>
      )}
    </div>
  );
}
