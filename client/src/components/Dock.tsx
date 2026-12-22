import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import './dock.css';

/** Phones held upright (the same limit as dock.css). */
const DOCKED = '(max-width: 559px) and (orientation: portrait)';
function onDocked(changed: () => void) {
  const query = matchMedia(DOCKED);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

/** Whether what is in a Dock stays at the bottom of the screen, instead of after the table. */
export const useDocked = () => useSyncExternalStore(onDocked, () => matchMedia(DOCKED).matches);

interface Props {
  /** What is inside, for screen readers. */
  name: string;
  /** Shown while it is folded: `name` if missing. */
  label?: ReactNode;
  /** A few words on its handle while it is open. */
  info?: ReactNode;
  /** Selector of the part of the table needed to play. */
  target: string;
  /** Each new value brings `target` into view; null doesn't. */
  need: string | null;
  children: ReactNode;
}

/**
 * What a player plays with (cards, dice, buttons). On a phone held upright it stays at the
 * bottom of the screen, over the table that scrolls behind, and folds to show more of it.
 * Elsewhere it is as if it weren't there.
 */
export function Dock({ name, label, info, target, need, children }: Props) {
  const docked = useDocked();
  const [open, setOpen] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const bodyId = useId();

  // The page ends above it, whatever its height.
  useLayoutEffect(() => {
    const el = box.current;
    if (!docked || !el) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--dock', `${el.offsetHeight}px`);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el, { box: 'border-box' });
    return () => {
      watch.disconnect();
      root.style.removeProperty('--dock');
    };
  }, [docked]);

  useEffect(() => {
    const part = docked && need !== null && document.querySelector(target)?.getBoundingClientRect();
    if (!part || !box.current) return;
    const top = (document.querySelector('.game-bar')?.getBoundingClientRect().bottom ?? 0) + 8;
    const bottom = box.current.getBoundingClientRect().top - 16;
    const by = part.bottom > bottom ? part.bottom - bottom : Math.min(0, part.top - top);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (by) window.scrollBy({ top: by, behavior: calm ? 'auto' : 'smooth' });
  }, [docked, need, target]);

  return (
    <div ref={box} className={`dock ${open ? '' : 'folded'}`}>
      <button
        type="button"
        className="dock-handle"
        aria-label={name}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen(!open)}
      >
        {open ? info : (label ?? name)}
        <ChevronDown size={18} aria-hidden />
      </button>
      <div id={bodyId} className="dock-body">
        {children}
      </div>
    </div>
  );
}
