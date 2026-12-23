import { useEffect, type RefObject } from 'react';
import { dialogOpen } from './dialogOpen';

/** While `open`, a tap outside `ref` or the Esc key calls `close`, unless they are for a window over it. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const dismiss = (e: Event) => {
      if (e.defaultPrevented || dialogOpen()) return;
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, [ref, open, close]);
}
