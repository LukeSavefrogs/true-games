import { t } from '@lingui/core/macro';
import { MailCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { tError } from '../i18n';
import { verifyEmail } from '../net/account';

type State = { status: 'checking' } | { status: 'done' } | { status: 'error'; error: string };

/** Page opened from the confirmation link in the welcome email. */
export function VerifyEmailPage() {
  // Token in the fragment, so it never reaches the server's logs.
  const { hash } = useLocation();
  const token = /^#[A-Za-z0-9_-]{43}$/.test(hash) ? hash.slice(1) : null;
  const [state, setState] = useState<State>({ status: 'checking' });

  useEffect(() => {
    if (!token) return;
    let alive = true;
    void verifyEmail(token).then((res) => {
      if (alive) setState(res.ok ? { status: 'done' } : { status: 'error', error: tError(res) });
    });
    return () => {
      alive = false;
    };
  }, [token]);

  const shown: State = token
    ? state
    : { status: 'error', error: t`This link is not valid. Open it again from the email.` };

  return (
    <div className="form-page">
      <h1 className="with-icon">
        <MailCheck size={30} /> {t`Confirm email`}
      </h1>
      <section className="card stack">
        {shown.status === 'checking' && <p className="muted">{t`Checking the link…`}</p>}
        {shown.status === 'done' && (
          <>
            <p>{t`Done! Your email is confirmed: you can use it to recover your password if you forget it.`}</p>
            <Link className="btn primary" to="/games" replace>
              {t`Go to the games`}
            </Link>
          </>
        )}
        {shown.status === 'error' && (
          <>
            <p className="error">{shown.error}</p>
            <p className="muted">{t`You can ask for a new confirmation link from your profile.`}</p>
            <Link className="btn" to="/account" replace>
              {t`Go to your profile`}
            </Link>
          </>
        )}
      </section>
    </div>
  );
}
