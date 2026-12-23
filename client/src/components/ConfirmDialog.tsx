import { t } from '@lingui/core/macro';
import { useRef } from 'react';
import { Window } from './Dialog';

interface Props {
  question: string;
  /** The button that goes on. */
  yes: string;
  onYes: () => void;
  /** Annulla, Esc and a tap outside. */
  onNo: () => void;
}

/** Asks before something that can't be undone with a tap. */
export function ConfirmDialog({ question, yes, onYes, onNo }: Props) {
  const no = useRef<HTMLButtonElement>(null);
  return (
    <Window label={question} alert initialFocus={no} onClose={onNo}>
      <div className="stack">
        <p>{question}</p>
        <div className="row">
          <button ref={no} type="button" className="btn grow" onClick={onNo}>
            {t`Annulla`}
          </button>
          <button type="button" className="btn danger grow" onClick={onYes}>
            {yes}
          </button>
        </div>
      </div>
    </Window>
  );
}
