import { t } from '@lingui/core/macro';
import { LogOut } from 'lucide-react';
import { useRef } from 'react';
import { Window } from './Dialog';
import { Button } from './ui/Button';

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
  const stay = useRef<HTMLButtonElement>(null);
  if (!open) return null;
  return (
    // Esc and a tap outside keep playing.
    <Window label={title ?? t`Abbandonare la partita?`} alert initialFocus={stay} onClose={onStay}>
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
          <Button ref={stay} className="btn grow" onClick={onStay}>
            {t`Continua a giocare`}
          </Button>
          <Button className="btn danger grow" onClick={onLeave}>
            <LogOut size={18} /> {leaveLabel ?? t`Esci`}
          </Button>
        </div>
      </div>
    </Window>
  );
}
