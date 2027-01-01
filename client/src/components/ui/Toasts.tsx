import { Toast } from '@base-ui/react/toast';
import { t } from '@lingui/core/macro';
import { X } from 'lucide-react';
import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { useLang } from '../../i18n';

/** A message over the page, on any page. */
export interface Notice {
  id: string;
  /** What it is about: when it changes, the message is updated in place. */
  about: unknown;
  /** Built with the parts below. */
  content: ReactNode;
  className?: string;
  /** Goes away by itself after so long; without it, it stays until closed. */
  timeout?: number;
  /** It asks for an answer: a swipe doesn't close it. */
  keepOnSwipe?: boolean;
  /** Closed by the player or by time: the caller stops listing it. */
  onClose?: () => void;
  /** As `onClose`, but once it's off the screen. */
  onRemoved?: () => void;
}

/** Shows these messages as long as they are listed. */
export function useNotices(notices: Notice[]) {
  const { add, close } = Toast.useToastManager();
  const shown = useRef(new Map<string, unknown>());
  useEffect(() => {
    for (const { id, about, onClose, onRemoved, timeout = 0, ...data } of notices) {
      if (shown.current.has(id) && shown.current.get(id) === about) continue;
      shown.current.set(id, about);
      add({
        id,
        timeout,
        // Not when it's closed here below, because it's no longer listed (e.g. an invite accepted).
        onClose: () => shown.current.has(id) && onClose?.(),
        onRemove: onRemoved,
        data,
      });
    }
    for (const id of [...shown.current.keys()]) {
      if (notices.some((n) => n.id === id)) continue;
      shown.current.delete(id);
      close(id);
    }
  });
}

/**
 * The messages at the bottom of the page. `children` are the components that
 * list them (see `useNotices`). Pointing at one stops the time of all of them.
 */
export function Toasts({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider limit={Number.POSITIVE_INFINITY}>
      {children}
      <ToastList />
    </Toast.Provider>
  );
}

function ToastList() {
  const lang = useLang();
  const { toasts } = Toast.useToastManager<Pick<Notice, 'content' | 'className' | 'keepOnSwipe'>>();
  return (
    <Toast.Viewport className="toasts" aria-label={t`Notifications`}>
      {toasts.map((toast) => (
        <Toast.Root
          key={toast.id}
          toast={toast}
          className={`toast ${toast.data?.className ?? ''}`}
          swipeDirection={toast.data?.keepOnSwipe ? [] : ['down', 'left', 'right']}
          // Esc closes the message with the focus, not also the result behind it.
          onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}
        >
          {/* The content is kept as it was listed: a new language builds it again. */}
          <Fragment key={lang}>{toast.data?.content}</Fragment>
        </Toast.Root>
      ))}
    </Toast.Viewport>
  );
}

/** The heading of a message. */
export function ToastTitle({ className, children }: { className?: string; children: ReactNode }) {
  return <Toast.Title render={<b className={className} />}>{children}</Toast.Title>;
}

/** The text under the heading. */
export function ToastDescription({ className, children }: { className?: string; children: ReactNode }) {
  return <Toast.Description render={<span className={className} />}>{children}</Toast.Description>;
}

interface LinkProps {
  disabled?: boolean;
  title?: string;
  onClick: () => void;
  children: ReactNode;
}

/** A link in a message, which closes it. */
export function ToastLink(props: LinkProps) {
  return <Toast.Close className="link-btn" aria-hidden={false} {...props} />;
}

/** The X that closes a message. */
export function ToastClose() {
  return (
    // Base UI hides it from screen readers while messages are piled up: here they never are.
    <Toast.Close className="icon-btn" aria-label={t`Close`} aria-hidden={false}>
      <X size={18} />
    </Toast.Close>
  );
}
