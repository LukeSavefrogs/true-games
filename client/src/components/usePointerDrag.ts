import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

/** A pointer that moves this far (in px) drags instead of tapping. */
const DRAG_PX = 6;
/** Clicks this soon after a drag ends belong to it and are ignored. */
const CLICK_AFTER_DRAG_MS = 400;

/** What is dragged (`item`), where the pointer is, and where it would go if dropped now. */
export interface PointerDrag<I, T> {
  item: I;
  x: number;
  y: number;
  target: T | null;
}

interface Options<K, I, T> {
  /** What moves with the thing pressed (e.g. all the selected cards). */
  pick: (key: K) => I;
  /** Valid target under the pointer, or null. */
  resolve: (x: number, y: number, item: I) => T | null;
  drop: (target: T, item: I) => void;
}

/**
 * Dragging with pointer events, so it works with a mouse, a finger or a pen.
 * A press that doesn't move is left to the click. Give the dragged elements
 * `touch-action: none`, or a finger scrolls the page instead.
 */
export function usePointerDrag<K, I, T>(options: Options<K, I, T>) {
  const [drag, setDrag] = useState<PointerDrag<I, T> | null>(null);
  const opts = useRef(options);
  opts.current = options;
  const endedAt = useRef(-Infinity);
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  function start(e: ReactPointerEvent, key: K) {
    if (!e.isPrimary || e.button !== 0) return;
    stop.current?.();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let current: PointerDrag<I, T> | null = null;
    const mine = (ev: PointerEvent) => ev.pointerId === e.pointerId;
    const move = (ev: PointerEvent) => {
      if (!mine(ev)) return;
      if (!current) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < DRAG_PX) return;
        current = { item: opts.current.pick(key), x: x0, y: y0, target: null };
      }
      current = {
        ...current,
        x: ev.clientX,
        y: ev.clientY,
        target: opts.current.resolve(ev.clientX, ev.clientY, current.item),
      };
      setDrag(current);
    };
    const end = (ev: PointerEvent) => {
      if (!mine(ev)) return;
      finish();
      if (!current) return;
      endedAt.current = performance.now();
      setDrag(null);
      if (ev.type === 'pointerup' && current.target !== null) opts.current.drop(current.target, current.item);
    };
    const finish = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      stop.current = undefined;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stop.current = () => {
      finish();
      setDrag(null);
    };
  }

  /** The click that ends a drag isn't a tap. */
  const justDragged = () => performance.now() - endedAt.current < CLICK_AFTER_DRAG_MS;

  return { drag, start, justDragged };
}
