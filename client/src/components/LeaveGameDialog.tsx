import { t } from '@lingui/core/macro';
import { LogOut } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface Props {
  open: boolean;
  /** Title and label of the dialog (default: leaving the game). */
  title?: string;
  onLeave: () => void;
  onStay: () => void;
  /** What leaving does (default: an online game, interrupted for everyone). */
  message?: string;
  /** Hint under the message; null for none. */
  hint?: string | null;
  /** Label of the button that leaves. */
  leaveLabel?: string;
}

/** Asks before leaving a game in progress (by default an online one, which is interrupted for everyone). */
export function LeaveGameDialog({ open, title, onLeave, onStay, message, hint, leaveLabel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-label={title ?? t`Abbandonare la partita?`}
      // Esc and a click outside keep playing.
      onClose={onStay}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className="stack">
        <h2>{title ?? t`Abbandonare la partita?`}</h2>
        <p>{message ?? t`Se esci, la partita viene interrotta per tutti i giocatori.`}</p>
        {hint !== null && (
          <p className="hint">
            {hint ??
              t`Puoi aprire la classifica o le altre pagine dal menu in alto senza interromperla: potrai sempre tornarci.`}
          </p>
        )}
        <div className="row">
          <button className="btn grow" autoFocus onClick={onStay}>
            {t`Continua a giocare`}
          </button>
          <button className="btn danger grow" onClick={onLeave}>
            <LogOut size={18} /> {leaveLabel ?? t`Esci`}
          </button>
        </div>
      </div>
    </dialog>
  );
}
