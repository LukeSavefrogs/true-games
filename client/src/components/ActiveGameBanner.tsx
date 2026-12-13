import { t, ph } from '@lingui/core/macro';
import { Play } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { findGame } from '../games';
import { tr } from '../i18n';
import { useActiveGame } from '../net/activeGame';

/** On every other page, a way back to the game you are playing. */
export function ActiveGameBanner() {
  const active = useActiveGame();
  const { pathname } = useLocation();
  if (!active || pathname.toUpperCase() === `/ROOM/${active.code}`) return null;
  const game = findGame(active.gameId);
  const Icon = game?.icon ?? Play;
  return (
    <div className="banner" role="status">
      <Icon size={18} aria-hidden />
      <span>{game ? t`Hai una partita di ${ph({ game: tr(game.name) })} in corso.` : t`Hai una partita in corso.`}</span>
      <Link to={`/room/${active.code}`} className="btn primary">
        <Play size={16} /> {t`Torna alla partita`}
      </Link>
    </div>
  );
}
