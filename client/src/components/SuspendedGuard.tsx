import { plural, t } from '@lingui/core/macro';
import { ArrowLeft, Play } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { endSuspendedGames, suspendedGames } from '../games/suspended';
import { listNames, tr } from '../i18n';
import { Window } from './Dialog';
import { Button } from './ui/Button';

/*
 * Before playing, asks to end the single-player games left halfway (they end
 * as lost, or as won if already won, e.g. 2048 after its 2048 tile): the
 * player may not know that playing another game ends them.
 */

interface Suspended {
  name: string;
  won: boolean;
}

const suspendedList = (gameId?: string): Suspended[] =>
  suspendedGames(gameId).map((g) => ({ name: tr(g.name), won: g.won }));

interface PromptProps {
  list: Suspended[];
  /** The button going back, where the focus starts. */
  back: RefObject<HTMLButtonElement | null>;
  onCancel: () => void;
  onPlay: () => void;
}

function SuspendedPrompt({ list, back, onCancel, onPlay }: PromptProps) {
  const names = list.map((g) => g.name);
  const games = listNames(names);
  const won = list.filter((g) => g.won).map((g) => g.name);
  const lost = list.filter((g) => !g.won).map((g) => g.name);
  const wonGames = listNames(won);
  const lostGames = listNames(lost);
  return (
    <div className="stack center">
      <h2>{plural(names.length, { one: 'Partita in sospeso', other: 'Partite in sospeso' })}</h2>
      {won.length === 0 ? (
        <p>
          {plural(names.length, {
            one: `Hai una partita di ${games} lasciata a metà: se giochi a questo gioco finisce come persa e non potrai riprenderla.`,
            other: `Hai delle partite lasciate a metà (${games}): se giochi a questo gioco finiscono come perse e non potrai riprenderle.`,
          })}
        </p>
      ) : names.length === 1 ? (
        <p>{t`Hai una partita di ${games} lasciata a metà e già vinta: se giochi a questo gioco finisce, conta come vinta e non potrai riprenderla.`}</p>
      ) : (
        <p>
          {t`Hai delle partite lasciate a metà (${games}): se giochi a questo gioco finiscono e non potrai riprenderle.`}{' '}
          {plural(won.length, {
            one: `Quella di ${wonGames} l'hai già vinta e conta come vinta.`,
            other: `Quelle di ${wonGames} le hai già vinte e contano come vinte.`,
          })}
          {lost.length > 0 &&
            ' ' +
              plural(lost.length, {
                one: `Quella di ${lostGames} conta come persa.`,
                other: `Quelle di ${lostGames} contano come perse.`,
              })}
        </p>
      )}
      <div className="row">
        <Button ref={back} className="btn grow" onClick={onCancel}>
          <ArrowLeft size={18} /> {t`Torna indietro`}
        </Button>
        <Button className="btn primary grow" onClick={onPlay}>
          <Play size={18} /> {t`Gioca comunque`}
        </Button>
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
  const [list] = useState(() => suspendedList(gameId));
  const [confirmed, setConfirmed] = useState(list.length === 0);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  if (confirmed) return children;

  function play() {
    endSuspendedGames(gameId);
    setConfirmed(true);
  }

  return (
    <div className="game-area">
      <div className="card" role="alertdialog" aria-label={t`Partita in sospeso`}>
        <SuspendedPrompt list={list} back={back} onCancel={onCancel} onPlay={play} />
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
  const [pending, setPending] = useState<{ run: () => void; list: Suspended[] } | null>(null);
  const back = useRef<HTMLButtonElement>(null);

  function ask(run: () => void) {
    const list = suspendedList();
    if (list.length === 0) run();
    else setPending({ run, list });
  }

  function play() {
    const run = pending?.run;
    setPending(null);
    endSuspendedGames();
    run?.();
  }

  const dialog = pending && (
    // Esc and a tap outside don't play.
    <Window label={t`Partita in sospeso`} alert initialFocus={back} onClose={() => setPending(null)}>
      <SuspendedPrompt list={pending.list} back={back} onCancel={() => setPending(null)} onPlay={play} />
    </Window>
  );
  return { ask, dialog };
}
