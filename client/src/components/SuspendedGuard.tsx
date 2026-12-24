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
      <h2>{plural(names.length, { one: 'Unfinished game', other: 'Unfinished games' })}</h2>
      {won.length === 0 ? (
        <p>
          {plural(names.length, {
            one: `You have a ${games} game left halfway: if you play this game it ends as lost and you can't resume it.`,
            other: `You have games left halfway (${games}): if you play this game they end as lost and you can't resume them.`,
          })}
        </p>
      ) : names.length === 1 ? (
        <p>{t`You have a ${games} game left halfway that you've already won: if you play this game it ends, counts as won and you can't resume it.`}</p>
      ) : (
        <p>
          {t`You have games left halfway (${games}): if you play this game they end and you can't resume them.`}{' '}
          {plural(won.length, {
            one: `You've already won the ${wonGames} one, so it counts as won.`,
            other: `You've already won the ${wonGames} ones, so they count as won.`,
          })}
          {lost.length > 0 &&
            ' ' +
              plural(lost.length, {
                one: `The ${lostGames} one counts as lost.`,
                other: `The ${lostGames} ones count as lost.`,
              })}
        </p>
      )}
      <div className="row">
        <Button ref={back} className="btn grow" onClick={onCancel}>
          <ArrowLeft size={18} /> {t`Go back`}
        </Button>
        <Button className="btn primary grow" onClick={onPlay}>
          <Play size={18} /> {t`Play anyway`}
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
      <div className="card" role="alertdialog" aria-label={t`Unfinished game`}>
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
    <Window label={t`Unfinished game`} alert initialFocus={back} onClose={() => setPending(null)}>
      <SuspendedPrompt list={pending.list} back={back} onCancel={() => setPending(null)} onPlay={play} />
    </Window>
  );
  return { ask, dialog };
}
