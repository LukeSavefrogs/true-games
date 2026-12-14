import { plural, t } from '@lingui/core/macro';
import { ArrowLeft, Play } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { endSuspendedGames, suspendedGames } from '../games/suspended';
import { listNames, tr } from '../i18n';

interface Props {
  /** The game about to be played, if it's one that can be left halfway: its own saved game stays. */
  gameId?: string;
  /** Doesn't play: e.g. back to the previous page or menu. */
  onCancel: () => void;
  children: ReactNode;
}

/**
 * Before playing, asks to end the single-player games left halfway (they end
 * as lost): the player may not know that playing another game ends them.
 * With none, or once confirmed, shows the game.
 */
export function SuspendedGuard({ gameId, onCancel, children }: Props) {
  const [names] = useState(() => suspendedGames(gameId).map((n) => tr(n)));
  const [confirmed, setConfirmed] = useState(names.length === 0);
  if (confirmed) return children;

  function play() {
    endSuspendedGames(gameId);
    setConfirmed(true);
  }

  const games = listNames(names);
  return (
    <div className="game-area">
      <div className="card stack center" role="alertdialog" aria-label={t`Partita in sospeso`}>
        <h2>{plural(names.length, { one: 'Partita in sospeso', other: 'Partite in sospeso' })}</h2>
        <p>
          {plural(names.length, {
            one: `Hai una partita di ${games} lasciata a metà: se giochi a questo gioco finisce come persa e non potrai riprenderla.`,
            other: `Hai delle partite lasciate a metà (${games}): se giochi a questo gioco finiscono come perse e non potrai riprenderle.`,
          })}
        </p>
        <div className="row">
          <button className="btn grow" autoFocus onClick={onCancel}>
            <ArrowLeft size={18} /> {t`Torna indietro`}
          </button>
          <button className="btn primary grow" onClick={play}>
            <Play size={18} /> {t`Gioca comunque`}
          </button>
        </div>
      </div>
    </div>
  );
}
