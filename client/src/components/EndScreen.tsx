import { t, plural, ph } from '@lingui/core/macro';
import type { GameResult, Outcome, PlayerId } from '@veroplay/shared';
import { Check, ChevronDown, ChevronRight, ChevronUp, LayoutGrid, ListOrdered, RotateCcw } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { playSound } from '../audio';
import { listNames } from '../i18n';
import { useMarathon } from '../marathon/context';
import { useGameOverHere } from '../net/localPlay';
import { useEndDetailsAction } from './endDetails';
import { OutcomeIcon, OutcomeTitle, outcomeText } from './OutcomeTitle';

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
  /** Replaces "Rivincita" on its button. */
  rematchLabel?: string;
  /** Online: you asked for the rematch and wait for the others (pressing again takes it back). */
  rematchAsked?: boolean;
  /** Online: how many asked for the rematch, e.g. "1/2", also on the minimized result. */
  rematchCount?: string;
  /** Replaces the rematch button (e.g. "the host can start the rematch"). */
  rematch?: ReactNode;
  /** Called before going back to the catalog (e.g. to leave the room). */
  onBack?: () => void;
  /** Nowhere else to go (e.g. the next game starts by itself): no "Torna ai giochi". */
  stay?: boolean;
}

/** End of game: the outcome, "Rivincita" and "Torna ai giochi". */
export function EndScreen({
  outcome,
  title,
  detail,
  children,
  onRematch,
  rematchDisabled,
  rematchLabel,
  rematchAsked,
  rematchCount,
  rematch,
  onBack,
  stay,
}: Props) {
  // A jingle when the game ends: a fanfare, a sad tune or a neutral one.
  useEffect(() => playSound(outcome), [outcome]);
  // Friends stop seeing a game on the device as in progress.
  useGameOverHere();
  // Over the table, so it shows without scrolling; it can shrink to a pill to look at the table.
  const [open, setOpen] = useState(true);
  // The game's own details of the result (e.g. the points of the last deal).
  const details = useEndDetailsAction();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // Esc belongs to a dialog open over it (invites, a game's details), not to the result.
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal]')) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) {
    return (
      <button
        type="button"
        className={`end-pill end-${outcome}`}
        onClick={() => setOpen(true)}
        aria-label={t`Mostra il risultato`}
      >
        <OutcomeIcon outcome={outcome} size={20} />
        <span>{title ?? outcomeText(outcome)}</span>
        {rematchCount && (
          <span
            className="rematch-count with-icon"
            title={rematchLabel ? t`Hanno chiesto una nuova partita` : t`Hanno chiesto la rivincita`}
          >
            <RotateCcw size={14} /> {rematchCount}
          </span>
        )}
        <ChevronUp size={18} />
      </button>
    );
  }
  const card = (
    <div className={`card stack center end-screen end-${outcome}`} role="status">
      <button
        type="button"
        className="end-minimize"
        onClick={() => setOpen(false)}
        title={t`Riduci per vedere il tavolo`}
        aria-label={t`Riduci per vedere il tavolo`}
      >
        <ChevronDown size={20} />
      </button>
      <OutcomeTitle outcome={outcome} title={title}>
        {detail}
      </OutcomeTitle>
      {children}
      <div className="end-actions">
        {onRematch ? (
          <button
            className={`btn primary rematch-btn${rematchAsked ? ' asked' : ''}`}
            onClick={onRematch}
            disabled={rematchDisabled}
            aria-pressed={rematchAsked}
            title={rematchAsked ? t`Tocca di nuovo per annullare` : undefined}
          >
            {rematchAsked ? <Check size={18} /> : <RotateCcw size={18} />} {rematchLabel ?? t`Rivincita`}
            {rematchCount && <span className="rematch-count">{rematchCount}</span>}
          </button>
        ) : (
          rematch
        )}
        {details && (
          <button className="btn" onClick={details}>
            <ListOrdered size={18} /> {t`Dettagli`}
          </button>
        )}
        {!stay && (
          <Link to="/games" className="btn" onClick={onBack}>
            <LayoutGrid size={18} /> {t`Torna ai giochi`}
          </Link>
        )}
      </div>
    </div>
  );
  return (
    // Only the button (or Esc) shrinks it: a stray tap at the end of the
    // game must not hide the result.
    <div className="end-overlay">{card}</div>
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
