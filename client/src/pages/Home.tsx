import { t } from '@lingui/core/macro';
import { Trophy } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { InstallBanner } from '../components/InstallBanner';
import { PushBanner } from '../components/PushBanner';
import { SECTION_IDS, SECTIONS } from '../games/categories';
import { tr } from '../i18n';
import { leaveIdleRoom } from '../net/activeGame';

/** The sections of the catalog, as cards: each opens its games. */
export function Home() {
  // Leaving again on every connection is done by the App.
  useEffect(leaveIdleRoom, []);
  return (
    <>
      <InstallBanner />
      <PushBanner afterInstall />
      <h1 className="catalog-title">{t`A cosa vuoi giocare?`}</h1>
      <div className="catalog-modes">
        <Link to="/marathon" className="pill-link">
          <Trophy size={16} /> {t`Maratona`}
        </Link>
      </div>
      <div className="game-grid sections">
        {SECTION_IDS.map((id) => (
          <div key={id} className="game-card">
            <img className="game-art" src={SECTIONS[id].art} alt="" />
            <Link to={`/games/${id}`} className="game-link">
              <strong>{tr(SECTIONS[id].label)}</strong>
            </Link>
          </div>
        ))}
      </div>
    </>
  );
}
