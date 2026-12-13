import { t } from '@lingui/core/macro';
import { LogOut } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface Props {
  open: boolean;
  onLeave: () => void;
  onStay: () => void;
}

/** Asks before leaving a game in progress, which interrupts it for everyone. */
export function LeaveGameDialog({ open, onLeave, onStay }: Props) {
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
      aria-label={t`Abbandonare la partita?`}
      // Esc and a click outside keep playing.
      onClose={() => open && onStay()}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className="stack">
        <h2>{t`Abbandonare la partita?`}</h2>
        <p>{t`Se esci, la partita viene interrotta per tutti i giocatori.`}</p>
        <p className="hint">{t`Puoi aprire la classifica o le altre pagine dal menu in alto senza interromperla: potrai sempre tornarci.`}</p>
        <div className="row">
          <button className="btn grow" autoFocus onClick={onStay}>
            {t`Continua a giocare`}
          </button>
          <button className="btn danger grow" onClick={onLeave}>
            <LogOut size={18} /> {t`Esci`}
          </button>
        </div>
      </div>
    </dialog>
  );
}
