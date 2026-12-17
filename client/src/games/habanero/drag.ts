import { HABANERO } from '../../components/cards/timing';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

/** A pointer that moves this far (in px) drags the card instead of tapping it. */
const DRAG_PX = 6;
/** Clicks this soon after a drag ends belong to it and are ignored. */

export interface CardDrag<T> {
  id: number;
  x: number;
  y: number;
  /** Where the card would go if dropped now, null = nowhere. */
  target: T | null;
}

interface Options<T> {
  /** Valid target under the pointer, or null. */
  resolve: (x: number, y: number, id: number) => T | null;
  drop: (target: T, id: number) => void;
}

/**
 * Dragging a card with pointer events, so it works with a mouse, a finger or
 * a pen (the same hand-written approach as Battaglia Navale and Burraco). A
 * press that doesn't move is left to the click.
 */
export function useCardDrag<T>(options: Options<T>) {
  const [drag, setDrag] = useState<CardDrag<T> | null>(null);
  const opts = useRef(options);
  opts.current = options;
  const endedAt = useRef(-Infinity);
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  function start(e: ReactPointerEvent, id: number) {
    if (!e.isPrimary || e.button !== 0) return;
    stop.current?.();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let current: CardDrag<T> | null = null;
    const mine = (ev: PointerEvent) => ev.pointerId === e.pointerId;
    const move = (ev: PointerEvent) => {
      if (!mine(ev)) return;
      if (!current && Math.hypot(ev.clientX - x0, ev.clientY - y0) < DRAG_PX) return;
      current = { id, x: ev.clientX, y: ev.clientY, target: opts.current.resolve(ev.clientX, ev.clientY, id) };
      setDrag(current);
    };
    const end = (ev: PointerEvent) => {
      if (!mine(ev)) return;
      finish();
      if (!current) return;
      endedAt.current = performance.now();
      setDrag(null);
      if (ev.type === 'pointerup' && current.target !== null) opts.current.drop(current.target, current.id);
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
  const justDragged = () => performance.now() - endedAt.current < HABANERO.clickAfterDragMs;

  return { drag, start, justDragged };
}
