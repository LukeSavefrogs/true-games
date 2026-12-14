import { t, plural, ph } from '@lingui/core/macro';
import type { GameResult, Outcome, PlayerId } from '@veroplay/shared';
import { ChevronRight, LayoutGrid, RotateCcw } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { playSound } from '../audio';
import { listNames } from '../i18n';
import { useMarathon } from '../marathon/context';
import { useGameOverHere } from '../net/localPlay';
import { OutcomeTitle } from './OutcomeTitle';

interface Props {
  outcome: Outcome;
  /** Replaces "Hai vinto!" / "Hai perso" / "Parità". */
  title?: string;
  /** Line under the title (e.g. the points earned). */
  detail?: ReactNode;
  /** Shown between the title and the buttons (e.g. the rules of the rematch). */
  children?: ReactNode;
  /** Starts a new game against the same players; without it, `rematch` is shown instead. */
  onRematch?: () => void;
  rematchDisabled?: boolean;
  /** Replaces the rematch button (e.g. "the host can start the rematch"). */
  rematch?: ReactNode;
  /** Called before going back to the catalog (e.g. to leave the room). */
  onBack?: () => void;
}

/** End of game: the outcome, "Rivincita" and "Torna ai giochi". */
export function EndScreen({ outcome, title, detail, children, onRematch, rematchDisabled, rematch, onBack }: Props) {
  // A jingle when the game ends: a fanfare, a sad tune or a neutral one.
  useEffect(() => playSound(outcome), [outcome]);
  // Friends stop seeing a game on the device as in progress.
  useGameOverHere();
  return (
    <div className={`card stack center end-screen end-${outcome}`} role="status">
      <OutcomeTitle outcome={outcome} title={title}>
        {detail}
      </OutcomeTitle>
      {children}
      <div className="end-actions">
        {onRematch ? (
          <button className="btn primary" onClick={onRematch} disabled={rematchDisabled}>
            <RotateCcw size={18} /> {t`Rivincita`}
          </button>
        ) : (
          rematch
        )}
        <Link to="/games" className="btn" onClick={onBack}>
          <LayoutGrid size={18} /> {t`Torna ai giochi`}
        </Link>
      </div>
    </div>
  );
}

/**
 * Outcome of a local game. Against the CPU it's from your point of view
 * (`you`); on the same device there's no "you", so the title names the winners.
 */
export function localOutcome(
  result: GameResult,
  name: (id: PlayerId) => string,
  you?: PlayerId,
): { outcome: Outcome; title?: string } {
  const w = result.winners;
  if (w.length === 0) return { outcome: 'draw' };
  if (you !== undefined) return { outcome: w.includes(you) ? 'win' : 'loss' };
  const names = listNames(w.map(name));
  return {
    outcome: 'win',
    title: plural(w.length, { one: `Vince ${ph({ names })}!`, other: `Vincono ${ph({ names })}!` }),
  };
}

/** End screen of a local game, from its result. */
export function LocalEnd({
  result,
  name,
  you,
  onRematch,
  detail,
}: {
  result: GameResult;
  name: (id: PlayerId) => string;
  you?: PlayerId;
  onRematch: () => void;
  detail?: ReactNode;
}) {
  const { outcome, title } = localOutcome(result, name, you);
  const marathon = useMarathon();
  if (marathon) {
    // In a marathon there's no rematch: the result counts and the next game follows.
    const next = (
      <button className="btn primary" onClick={() => marathon.done(result)}>
        {t`Continua la maratona`} <ChevronRight size={18} />
      </button>
    );
    return <EndScreen outcome={outcome} title={title} detail={detail} rematch={next} />;
  }
  return <EndScreen outcome={outcome} title={title} detail={detail} onRematch={onRematch} />;
}
