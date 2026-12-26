import { Form } from '@base-ui/react/form';
import { t } from '@lingui/core/macro';
import { KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { PasswordInput } from '../components/PasswordInput';
import { useSignInConfirm } from '../components/SignInConfirm';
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
  const { ask, dialog } = useSignInConfirm();

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (password !== repeat) return setError(t`The two passwords don't match`);
    void ask(() => void save(token));
  }

  async function save(token: string) {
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
        <KeyRound size={30} /> {t`New password`}
      </h1>
      {token && valid === null ? (
        <p className="muted">{t`Checking the link…`}</p>
      ) : !token || !valid ? (
        <section className="card stack">
          <p>
            {token
              ? t`This link has expired or was already used. Ask for a new one from "Forgot your password?".`
              : t`This link is not valid. Open it again from the email, or ask for a new one.`}
          </p>
          <Link className="btn" to="/account">
            {t`Go to log in`}
          </Link>
        </section>
      ) : (
        <Form className="card stack" onSubmit={submit}>
          <TextField
            label={t`New password (at least 8 characters)`}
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
            label={t`Repeat the password`}
            control={
              <PasswordInput id="reset-repeat" autoComplete="new-password" value={repeat} onValueChange={setRepeat} />
            }
          />
          {error && <p className="error">{error}</p>}
          <Button type="submit" className="btn primary" disabled={busy || password.length < 8 || !repeat}>
            {t`Save and log in`}
          </Button>
          <p className="muted">{t`Other devices logged in to the account will be logged out.`}</p>
          {dialog}
        </Form>
      )}
    </div>
  );
}
