import { t } from '@lingui/core/macro';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  /** Its name, also shown at the top. */
  title: string;
  /** Shown at the top instead of the title. */
  heading?: ReactNode;
  className?: string;
  onClose: () => void;
  children?: ReactNode;
}

/**
 * A window over the page, open as long as it is rendered. The X, Esc and a tap
 * outside call `onClose`, where the caller stops rendering it.
 */
export function Dialog({ title, heading, className = '', onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${className}`}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <div className="rules-head">
        {heading ?? <h2>{title}</h2>}
        <button type="button" className="icon-btn" onClick={() => ref.current?.close()} aria-label={t`Chiudi`}>
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
