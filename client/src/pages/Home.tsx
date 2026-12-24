import { plural, t } from '@lingui/core/macro';
import { Network, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { InstallBanner } from '../components/InstallBanner';
import { OnboardingBanner } from '../components/OnboardingBanner';
import { PushBanner } from '../components/PushBanner';
import { gameList } from '../games';
import { inSection, SECTION_IDS, SECTIONS } from '../games/categories';
import { tr } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';
import { useOnboarding } from '../net/onboarding';

/** The sections of the catalog, as cards: each opens its games. The marathon and the tournament share the last place. */
export function Home() {
  // Leaving again on every connection is done by the App.
  useEffect(leaveIdleRoom, []);
  const onboarding = useOnboarding();
  return (
    <>
      {onboarding === 'invited' && <OnboardingBanner />}
      {onboarding === 'none' && (
        <>
          <InstallBanner />
          <PushBanner afterInstall />
        </>
      )}
      <h1 className="catalog-title">{t`A cosa vuoi giocare?`}</h1>
      <div className="section-grid">
        {SECTION_IDS.map((id) => {
          const games = gameList.filter((g) => inSection(g.id, id)).length;
          return (
            <Link key={id} to={`/games/${id}`} className={`section-card ${id}`}>
              <img src={SECTIONS[id].art} alt="" />
              <span className="section-text">
                <strong>{tr(SECTIONS[id].label)}</strong>
                <span>{plural(games, { one: '# gioco', other: '# giochi' })}</span>
              </span>
            </Link>
          );
        })}
        <div className="section-modes">
          <Link to="/marathon" className="section-card mode">
            <Trophy aria-hidden />
            <span className="section-text">
              <strong>{t`Maratona`}</strong>
              <span>{t`3 o 5 giochi di fila`}</span>
            </span>
          </Link>
          <Link to="/tournament" className="section-card mode">
            <Network aria-hidden />
            <span className="section-text">
              <strong>{t`Torneo`}</strong>
              <span>{t`6 o 14 giocatori`}</span>
            </span>
          </Link>
        </div>
      </div>
    </>
  );
}
