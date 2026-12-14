import { t } from '@lingui/core/macro';
import { ArrowLeft } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { RulesButton } from '../components/RulesButton';
import { findGame, type LocalMode } from '../games';
import { endSuspendedGames, isResumable } from '../games/suspended';
import { tr } from '../i18n';

export function LocalPage() {
  const { gameId, mode } = useParams();
  const game = findGame(gameId);
  const available = !!game && game.localModes.includes(mode as LocalMode);
  // Playing another game ends the ones left halfway; a game that can be
  // resumed does it itself, once played (its menu alone ends nothing).
  useEffect(() => {
    if (game && available && !isResumable(game.id, mode!)) endSuspendedGames();
  }, [available, game?.id, mode]);
  if (!game || !game.localModes.includes(mode as LocalMode)) return <p>{t`Modalità non disponibile.`}</p>;
  return (
    <>
      <div className="room-head">
        <Link to={`/game/${game.id}`} className="back">
          <ArrowLeft size={18} /> {tr(game.name)}
        </Link>
        <RulesButton Rules={game.Rules} title={tr(game.name)} discreet />
      </div>
      <game.Local mode={mode as LocalMode} />
    </>
  );
}
