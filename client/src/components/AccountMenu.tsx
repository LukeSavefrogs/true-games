import { Popover } from '@base-ui/react/popover';
import { t, plural } from '@lingui/core/macro';
import { ChevronRight, CircleHelp, Languages, Sparkles, SunMoon, UserRound, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { env } from '../env';
import { useAccount } from '../net/account';
import { useFriends } from '../net/friends';
import { Avatar } from './Avatar';
import { LanguageChoice } from './LanguagePicker';
import { ThemeChoice } from './ThemeChoice';
import { TOUR_STATE } from './Tour';

/** Avatar button of the top bar, opening profile, friends, what's new, the tour, language and theme. */
export function AccountMenu() {
  const account = useAccount();
  const requests = useFriends().view?.incoming.length ?? 0;
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // biome-ignore lint/correctness/useExhaustiveDependencies: closes on navigation
  useEffect(() => setOpen(false), [pathname]);

  const name = account?.username ?? t`Ospite`;
  const label = requests
    ? plural(requests, { one: 'Menu, # richiesta di amicizia', other: 'Menu, # richieste di amicizia' })
    : t`Menu`;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={`account-toggle${['/account', '/friends', '/changelog'].includes(pathname) ? ' active' : ''}`}
        aria-label={label}
        title={label}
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
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={8} collisionPadding={8}>
          <Popover.Popup className="account-panel" aria-label={t`Menu`}>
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
            {env.VITE_ONBOARDING_ENABLED && (
              <Link to="/games" state={TOUR_STATE} className="account-row" onClick={() => setOpen(false)}>
                <CircleHelp size={18} /> {t`Tutorial`}
              </Link>
            )}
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
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
