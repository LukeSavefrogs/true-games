import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useBackGuard } from '../components/backGuard';
import { ErrorState, GamesLink } from '../components/ErrorState';
import { GameFrame } from '../components/GameFrame';
import { LeaveGameDialog } from '../components/LeaveGameDialog';
import { RulesButton } from '../components/RulesButton';
import { SuspendedGuard } from '../components/SuspendedGuard';
import { findGame, type LocalMode } from '../games';
import { LocalMatchClock } from '../games/matchClock';
import { SaveScope } from '../games/saveLocal';
import { isResumable } from '../games/suspended';
import { tr } from '../i18n';
import { ReportLocalGames, UNSAVED } from '../net/localGames';
import { useMidGame, usePlayingHere } from '../net/localPlay';
import GameDie from '~icons/noto/game-die';

export function LocalPage() {
  const { gameId, mode } = useParams();
  const game = findGame(gameId);
  const navigate = useNavigate();
  usePlayingHere(game?.id ?? null);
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
        title={t`Mode not available`}
        message={t`This game mode doesn't exist, or the link is wrong.`}
      >
        <GamesLink />
      </ErrorState>
    );
  }
  return (
    <>
      <GameFrame
        title={tr(game.name)}
        rules={<RulesButton Rules={game.Rules} title={tr(game.name)} discreet />}
        ownClock={game.ownClock}
        onExit={() => (midGame ? setConfirmLeave(true) : leave())}
      >
        {isResumable(game.id, mode!) ? (
          // It asks itself, once a game is started (its menu alone ends nothing).
          <>
            <game.Local mode={mode as LocalMode} />
            <LocalMatchClock />
          </>
        ) : (
          // Playing another game ends the ones left halfway, once confirmed.
          <SuspendedGuard key={`${game.id}/${mode}`} onCancel={() => navigate(`/game/${game.id}`)}>
            {/* A reload brings the game back; leaving the page forgets it. */}
            <SaveScope key={`${game.id}/${mode}`} name={`${game.id}/${mode}`} page>
              <game.Local mode={mode as LocalMode} />
              <LocalMatchClock keep={!UNSAVED.includes(game.id)} />
              {!game.solo && (mode === 'cpu' || mode === 'local') && <ReportLocalGames gameId={game.id} mode={mode} />}
            </SaveScope>
          </SuspendedGuard>
        )}
      </GameFrame>
      <LeaveGameDialog
        open={confirmLeave && midGame}
        onLeave={leave}
        onStay={() => setConfirmLeave(false)}
        message={t`The game in progress will be lost.`}
        hint={null}
      />
    </>
  );
}
