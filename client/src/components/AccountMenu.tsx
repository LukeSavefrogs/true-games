import { t, plural } from '@lingui/core/macro';
import { ChevronRight, Languages, Sparkles, SunMoon, UserRound, Users } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAccount } from '../net/account';
import { useFriends } from '../net/friends';
import { Avatar } from './Avatar';
import { LanguageChoice } from './LanguagePicker';
import { ThemeChoice } from './ThemeChoice';

/** Avatar button of the top bar, opening profile, friends, what's new, language and theme. */
export function AccountMenu() {
  const account = useAccount();
  const requests = useFriends().view?.incoming.length ?? 0;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const { pathname } = useLocation();

  // Closes on navigation, on a tap outside and on Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const name = account?.username ?? t`Ospite`;
  const label = requests
    ? plural(requests, { one: 'Menu, # richiesta di amicizia', other: 'Menu, # richieste di amicizia' })
    : t`Menu`;

  return (
    <div className="account-menu" ref={ref}>
      <button
        type="button"
        className={`account-toggle${['/account', '/friends', '/changelog'].includes(pathname) ? ' active' : ''}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        title={label}
        onClick={() => setOpen((o) => !o)}
      >
        {account ? (
          <Avatar id={account.avatar} name={account.username} size={34} frame={account.frame} />
        ) : (
          <UserRound size={18} />
        )}
        {requests > 0 && (
          <span className="nav-badge" aria-hidden>
            {requests}
          </span>
        )}
      </button>
      {open && (
        <div className="account-panel" id={panelId}>
          <Link to="/account" className="account-head" onClick={() => setOpen(false)}>
            {account ? (
              <Avatar id={account.avatar} name={account.username} size={40} frame={account.frame} />
            ) : (
              <span className="account-guest">
                <UserRound size={20} />
              </span>
            )}
            <span className="account-who">
              <b>{name}</b>
              <small>{account ? t`Vedi il profilo` : t`Accedi o registrati`}</small>
            </span>
            <ChevronRight size={18} className="account-chevron" />
          </Link>
          <Link to="/friends" className="account-row" onClick={() => setOpen(false)}>
            <Users size={18} /> {t`Amici`}
            {requests > 0 && <span className="account-count">{requests}</span>}
          </Link>
          <Link to="/changelog" className="account-row" onClick={() => setOpen(false)}>
            <Sparkles size={18} /> {t`Novità`}
            <span className="account-version">v{__APP_VERSION__}</span>
          </Link>
          <div className="account-setting">
            <span className="with-icon">
              <Languages size={18} /> {t`Lingua`}
            </span>
            <LanguageChoice short />
          </div>
          <div className="account-setting">
            <span className="with-icon">
              <SunMoon size={18} /> {t`Tema`}
            </span>
            <ThemeChoice />
          </div>
        </div>
      )}
    </div>
  );
}
