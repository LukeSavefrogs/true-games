import { Trans } from '@lingui/react/macro';
import { t } from '@lingui/core/macro';
import { LayoutGrid } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { InstallBanner } from '../components/InstallBanner';
import { leaveIdleRoom } from '../net/activeGame';

/** Opening screen: the logo and a way into the catalog. */
export function WelcomePage() {
  useEffect(leaveIdleRoom, []);
  return (
    <>
      <InstallBanner />
      <section className="welcome">
        {/* Stacked: greeting, logo, wordmark. The logo is decorative: the wordmark names the site. */}
        <h1>
          <Trans>
            Benvenuto in <img src="/logo.png" alt="" />
            <span className="wordmark">TRUESAVE</span>
          </Trans>
        </h1>
        <p className="muted">{t`Giochi da fare insieme, online o sullo stesso dispositivo.`}</p>
        <Link to="/games" className="btn primary welcome-cta">
          <LayoutGrid size={20} /> {t`Sfoglia i nostri giochi`}
        </Link>
      </section>
    </>
  );
}
