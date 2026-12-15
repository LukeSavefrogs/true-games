import { t } from '@lingui/core/macro';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorState, GamesLink } from '../components/ErrorState';
import { RulesButton } from '../components/RulesButton';
import { SuspendedGuard } from '../components/SuspendedGuard';
import { findGame, type LocalMode } from '../games';
import { isResumable } from '../games/suspended';
import { tr } from '../i18n';
import { usePlayingHere } from '../net/localPlay';
import GameDie from '~icons/noto/game-die';

export function LocalPage() {
  const { gameId, mode } = useParams();
  const game = findGame(gameId);
  const navigate = useNavigate();
  usePlayingHere();
  if (!game || !game.localModes.includes(mode as LocalMode)) {
    return (
      <ErrorState icon={<GameDie />} title={t`Modalità non disponibile`} message={t`Questa modalità di gioco non esiste, o il link è sbagliato.`}>
        <GamesLink />
      </ErrorState>
    );
  }
  return (
    <>
      <div className="room-head">
        <Link to={`/game/${game.id}`} className="back">
          <ArrowLeft size={18} /> {tr(game.name)}
        </Link>
        <RulesButton Rules={game.Rules} title={tr(game.name)} discreet />
      </div>
      {isResumable(game.id, mode!) ? (
        // It asks itself, once a game is started (its menu alone ends nothing).
        <game.Local mode={mode as LocalMode} />
      ) : (
        // Playing another game ends the ones left halfway, once confirmed.
        <SuspendedGuard key={`${game.id}/${mode}`} onCancel={() => navigate(`/game/${game.id}`)}>
          <game.Local mode={mode as LocalMode} />
        </SuspendedGuard>
      )}
    </>
  );
}
