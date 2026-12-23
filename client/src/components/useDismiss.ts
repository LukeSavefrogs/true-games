import { useEffect, type RefObject } from 'react';
import { dialogOpen } from './dialogOpen';

/** While `open`, a tap outside `ref` or the Esc key calls `close`, unless they are for a window over it. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: Event) => {
      if (e.defaultPrevented || dialogOpen()) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== 'Escape') return;
        // The focus goes back to what opened it, instead of the top of the page.
        if (ref.current?.contains(document.activeElement))
          ref.current.querySelector<HTMLElement>('[aria-expanded]')?.focus();
        close();
      } else if (!ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, [ref, open, close]);
}
