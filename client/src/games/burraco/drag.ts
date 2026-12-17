import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

/** A pointer that moves this far (in px) drags the cards instead of tapping them. */
const DRAG_PX = 6;
/** Clicks this soon after a drag ends belong to it and are ignored. */
const CLICK_AFTER_DRAG_MS = 400;

/** Where the dragged cards would go if dropped now. */
export type DropTarget =
  { kind: 'discard' } | { kind: 'meld'; meld: number } | { kind: 'table' } | { kind: 'hand'; before: number | null };

export interface CardDrag {
  ids: number[];
  x: number;
  y: number;
  target: DropTarget | null;
}

interface Options {
  /** Cards that move with the one pressed (e.g. all the selected ones). */
  pick: (id: number) => number[];
  /** Valid target under the pointer, or null. */
  resolve: (x: number, y: number, ids: number[]) => DropTarget | null;
  drop: (target: DropTarget, ids: number[]) => void;
}

/**
 * Dragging cards of the hand with pointer events, so it works with a mouse, a
 * finger or a pen. A press that doesn't move is left to the click.
 */
export function useCardDrag(options: Options) {
  const [drag, setDrag] = useState<CardDrag | null>(null);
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
    let current: CardDrag | null = null;
    const mine = (ev: PointerEvent) => ev.pointerId === e.pointerId;
    const move = (ev: PointerEvent) => {
      if (!mine(ev)) return;
      if (!current) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < DRAG_PX) return;
        current = { ids: opts.current.pick(id), x: x0, y: y0, target: null };
      }
      current = {
        ...current,
        x: ev.clientX,
        y: ev.clientY,
        target: opts.current.resolve(ev.clientX, ev.clientY, current.ids),
      };
      setDrag(current);
    };
    const end = (ev: PointerEvent) => {
      if (!mine(ev)) return;
      finish();
      if (!current) return;
      endedAt.current = performance.now();
      setDrag(null);
      if (ev.type === 'pointerup' && current.target) opts.current.drop(current.target, current.ids);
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

/** The card of the hand to drop before, from the cards' positions on screen. */
export function handSlot(hand: HTMLElement, x: number, y: number, skip: number[]): number | null {
  const cards = [...hand.querySelectorAll<HTMLElement>('[data-card]')].filter(
    (el) => !skip.includes(Number(el.dataset.card)),
  );
  if (!cards.length) return null;
  // The nearest card: the dragged ones go before it or after it.
  let best = cards[0];
  let bestDist = Infinity;
  for (const el of cards) {
    const r = el.getBoundingClientRect();
    const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
    const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    const dist = dy * 4 + dx;
    if (dist < bestDist) {
      best = el;
      bestDist = dist;
    }
  }
  const r = best.getBoundingClientRect();
  // Cards overlap: the visible part of each one is its left side.
  const next = cards[cards.indexOf(best) + 1];
  const right = next && next.getBoundingClientRect().top === r.top ? next.getBoundingClientRect().left : r.right;
  if (x < (r.left + right) / 2) return Number(best.dataset.card);
  return next ? Number(next.dataset.card) : null;
}
