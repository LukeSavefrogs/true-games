import { t } from '@lingui/core/macro';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useBackGuard } from '../components/backGuard';
import { ErrorState, GamesLink } from '../components/ErrorState';
import { LeaveGameDialog } from '../components/LeaveGameDialog';
import { RulesButton } from '../components/RulesButton';
import { SuspendedGuard } from '../components/SuspendedGuard';
import { findGame, type LocalMode } from '../games';
import { SaveScope } from '../games/saveLocal';
import { isResumable } from '../games/suspended';
import { tr } from '../i18n';
import { ReportLocalGames } from '../net/localGames';
import { useMidGame, usePlayingHere } from '../net/localPlay';
import GameDie from '~icons/noto/game-die';

export function LocalPage() {
  const { gameId, mode } = useParams();
  const game = findGame(gameId);
  const navigate = useNavigate();
  usePlayingHere();
  // Leaving (the arrow or the browser's back) throws the game away: ask first.
  const midGame = useMidGame();
  const [confirmLeave, setConfirmLeave] = useState(false);
  useBackGuard(midGame, `/game/${gameId}/${mode}`, () => setConfirmLeave(true));
  const leave = () => {
    setConfirmLeave(false);
    navigate(`/game/${gameId}`, { replace: midGame });
  };
  if (!game?.Local || !game.localModes.includes(mode as LocalMode)) {
    return (
      <ErrorState
        icon={<GameDie />}
        title={t`Modalità non disponibile`}
        message={t`Questa modalità di gioco non esiste, o il link è sbagliato.`}
      >
        <GamesLink />
      </ErrorState>
    );
  }
  return (
    <>
      <div className="room-head">
        <Link
          to={`/game/${game.id}`}
          className="back"
          onClick={(e) => {
            if (!midGame) return;
            e.preventDefault();
            setConfirmLeave(true);
          }}
        >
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
          {/* A reload brings the game back; leaving the page forgets it. */}
          <SaveScope key={`${game.id}/${mode}`} name={`${game.id}/${mode}`} page>
            <game.Local mode={mode as LocalMode} />
            {!game.solo && (mode === 'cpu' || mode === 'local') && <ReportLocalGames gameId={game.id} mode={mode} />}
          </SaveScope>
        </SuspendedGuard>
      )}
      <LeaveGameDialog
        open={confirmLeave && midGame}
        onLeave={leave}
        onStay={() => setConfirmLeave(false)}
        message={t`La partita in corso andrà persa.`}
        hint={null}
      />
    </>
  );
}
