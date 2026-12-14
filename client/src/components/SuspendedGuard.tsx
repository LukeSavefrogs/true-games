import { plural, t } from '@lingui/core/macro';
import { ArrowLeft, Play } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { endSuspendedGames, suspendedGames } from '../games/suspended';
import { listNames, tr } from '../i18n';

/*
 * Before playing, asks to end the single-player games left halfway (they end
 * as lost): the player may not know that playing another game ends them.
 */

const suspendedNames = (gameId?: string) => suspendedGames(gameId).map((n) => tr(n));

function SuspendedPrompt({ names, onCancel, onPlay }: { names: string[]; onCancel: () => void; onPlay: () => void }) {
  const games = listNames(names);
  return (
    <div className="stack center">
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
        <button className="btn primary grow" onClick={onPlay}>
          <Play size={18} /> {t`Gioca comunque`}
        </button>
      </div>
    </div>
  );
}

interface Props {
  /** The game about to be played, if it's one that can be left halfway: its own saved game stays. */
  gameId?: string;
  /** Doesn't play: e.g. back to the previous page or menu. */
  onCancel: () => void;
  children: ReactNode;
}

/** Shows the game once the games left halfway are ended (asking first), or right away if there are none. */
export function SuspendedGuard({ gameId, onCancel, children }: Props) {
  const [names] = useState(() => suspendedNames(gameId));
  const [confirmed, setConfirmed] = useState(names.length === 0);
  if (confirmed) return children;

  function play() {
    endSuspendedGames(gameId);
    setConfirmed(true);
  }

  return (
    <div className="game-area">
      <div className="card" role="alertdialog" aria-label={t`Partita in sospeso`}>
        <SuspendedPrompt names={names} onCancel={onCancel} onPlay={play} />
      </div>
    </div>
  );
}

/**
 * For actions that start a game elsewhere (e.g. creating a room, which
 * friends may join at once): `ask(run)` runs it after ending the games left
 * halfway, asking first in a modal; `dialog` must be rendered.
 */
export function useSuspendedConfirm() {
  const [pending, setPending] = useState<{ run: () => void; names: string[] } | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (pending && d && !d.open) d.showModal();
  }, [pending]);

  function ask(run: () => void) {
    const names = suspendedNames();
    if (names.length === 0) run();
    else setPending({ run, names });
  }

  function play() {
    const run = pending?.run;
    ref.current?.close();
    endSuspendedGames();
    run?.();
  }

  const dialog = pending && (
    <dialog
      ref={ref}
      className="modal"
      aria-label={t`Partita in sospeso`}
      // Esc and a click outside don't play.
      onClose={() => setPending(null)}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <SuspendedPrompt names={pending.names} onCancel={() => ref.current?.close()} onPlay={play} />
    </dialog>
  );
  return { ask, dialog };
}
