import { Dialog as Base } from '@base-ui/react/dialog';
import { t } from '@lingui/core/macro';
import { X } from 'lucide-react';
import { createContext, use, type ReactNode, type RefObject } from 'react';
import { WINDOW_ATTR } from './dialogOpen';

/**
 * True while moves can't reach the server. A window opens at the end of the page, outside
 * the board made inert (see RoomPage): with this it takes no moves either.
 */
export const WindowLock = createContext(false);

interface WindowProps {
  /** Read by screen readers. */
  label: string;
  /** Its look: by default the one of the site's windows. */
  className?: string;
  backdropClassName?: string;
  /** For a question to answer before going on. */
  alert?: boolean;
  /** A tap outside doesn't close it, e.g. a result to read. */
  keepOnTapOutside?: boolean;
  /** Where the focus starts (default: the first control). */
  initialFocus?: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Usable even while moves can't reach the server. */
  head?: ReactNode;
  children?: ReactNode;
}

/**
 * A window over the page, without a heading of its own (see `Dialog` for one with it), open as
 * long as it is rendered. Esc and a tap outside call `onClose`, where the caller stops rendering it.
 */
export function Window({
  label,
  className = 'modal',
  backdropClassName = 'modal-backdrop',
  alert = false,
  keepOnTapOutside = false,
  initialFocus,
  onClose,
  head,
  children,
}: WindowProps) {
  const locked = use(WindowLock);
  return (
    <Base.Root open onOpenChange={(open) => !open && onClose()} disablePointerDismissal={keepOnTapOutside}>
      <Base.Portal>
        {/* One over another darkens it too. */}
        <Base.Backdrop className={backdropClassName} forceRender />
        <Base.Popup
          className={`window ${className}`}
          aria-label={label}
          aria-modal
          role={alert ? 'alertdialog' : 'dialog'}
          initialFocus={initialFocus}
          {...{ [WINDOW_ATTR]: '' }}
        >
          {head}
          <div className="window-body" inert={locked}>
            {children}
          </div>
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}

interface Props {
  /** Its name, also shown at the top. */
  title: string;
  /** Shown at the top instead of the title. */
  heading?: ReactNode;
  className?: string;
  initialFocus?: RefObject<HTMLElement | null>;
  onClose: () => void;
  children?: ReactNode;
}

/** A window with its title and an X at the top. */
export function Dialog({ title, heading, className = '', initialFocus, onClose, children }: Props) {
  return (
    <Window
      label={title}
      className={`modal ${className}`}
      initialFocus={initialFocus}
      onClose={onClose}
      head={
        <div className="rules-head">
          {heading ?? <h2>{title}</h2>}
          <Base.Close className="icon-btn" aria-label={t`Chiudi`}>
            <X size={18} />
          </Base.Close>
        </div>
      }
    >
      {children}
    </Window>
  );
}
