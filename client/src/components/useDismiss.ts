import { useEffect, type RefObject } from 'react';
import { dialogOpen } from './dialogOpen';

/** While `open`, a tap outside `ref` or the Esc key calls `close`, unless they are for a window or a menu over it. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: Event) => {
      if (e.defaultPrevented || dialogOpen()) return;
      // A menu opened from inside (e.g. the profile) is at the end of the page: it closes first.
      if (ref.current?.querySelector('[data-popup-open]')) return;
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
