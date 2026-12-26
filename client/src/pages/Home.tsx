import { plural, t } from '@lingui/core/macro';
import { Network, Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { InstallBanner } from '../components/InstallBanner';
import { PushBanner } from '../components/PushBanner';
import { gameList } from '../games';
import { inSection, SECTION_IDS, SECTIONS } from '../games/categories';
import { tr } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';

/** The sections of the catalog, as cards: each opens its games. The marathon and the tournament share the last place. */
export function Home() {
  // Leaving again on every connection is done by the App.
  useEffect(leaveIdleRoom, []);
  return (
    <>
      <InstallBanner />
      <PushBanner afterInstall />
      <h1 className="catalog-title">{t`What do you want to play?`}</h1>
      <div className="section-grid">
        {SECTION_IDS.map((id) => {
          const games = gameList.filter((g) => inSection(g.id, id)).length;
          return (
            <Link key={id} to={`/games/${id}`} className={`section-card ${id}`}>
              <img src={SECTIONS[id].art} alt="" />
              <span className="section-text">
                <strong>{tr(SECTIONS[id].label)}</strong>
                <span>{plural(games, { one: '# game', other: '# games' })}</span>
              </span>
            </Link>
          );
        })}
        <div className="section-modes">
          <Link to="/marathon" className="section-card mode">
            <Trophy aria-hidden />
            <span className="section-text">
              <strong>{t`Marathon`}</strong>
              <span>{t`3 or 5 games in a row`}</span>
            </span>
          </Link>
          <Link to="/tournament" className="section-card mode">
            <Network aria-hidden />
            <span className="section-text">
              <strong>{t`Tournament`}</strong>
              <span>{t`6 or 14 players`}</span>
            </span>
          </Link>
        </div>
      </div>
    </>
  );
}
