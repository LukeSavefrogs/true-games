import { t } from '@lingui/core/macro';
import { BookOpen, X } from 'lucide-react';
import { useRef, type ComponentType } from 'react';

interface Props {
  Rules: ComponentType;
  title: string;
  /** During a game: a small text link instead of the "Regole" button, so it doesn't take space. */
  discreet?: boolean;
}

/** "Regole" button (or link) that opens the game's rules in a dialog. */
export function RulesButton({ Rules, title, discreet = false }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      {discreet ? (
        <button
          className="rules-link"
          onClick={() => dialog.current?.showModal()}
          title={t`Regole: ${title}`}
          aria-label={t`Regole: ${title}`}
        >
          <BookOpen size={13} /> <span className="rules-label">{t`Regole`}</span>
        </button>
      ) : (
        <button className="rules-btn" onClick={() => dialog.current?.showModal()}>
          <BookOpen size={16} /> <span className="rules-label">{t`Regole`}</span>
        </button>
      )}
      <dialog
        ref={dialog}
        className="modal rules-modal"
        aria-label={t`Regole: ${title}`}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="rules-head">
          <h2>{t`Regole: ${title}`}</h2>
          <button className="icon-btn" onClick={() => dialog.current?.close()} aria-label={t`Chiudi`}>
            <X size={18} />
          </button>
        </div>
        <Rules />
      </dialog>
    </>
  );
}
