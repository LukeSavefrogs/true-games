import { t } from '@lingui/core/macro';
import { useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { usePointerDrag } from '../usePointerDrag';
import './cardPlay.css';

interface Options<K, T> {
  /** Whether this card of the hand can be played now: the others don't react. */
  canPlay: (key: K) => boolean;
  /** A card stays lifted only until this changes (e.g. the turn). */
  situation: string;
  /** Plays the lifted card, tapped again or sent to the table. False if there is still something to choose. */
  play: (key: K) => unknown;
  /** Where the card goes if dropped on this element, or null. */
  resolve: (el: Element, key: K) => T | null;
  drop: (target: T, key: K) => void;
}

/**
 * How a card of the hand is played, the same in every game: a tap lifts it, a
 * second tap (or a tap on the table) plays it. It can be dragged too.
 */
export function useCardPlay<K extends string | number, T>({ canPlay, situation, play, resolve, drop }: Options<K, T>) {
  const [lift, setLift] = useState<{ key: K; situation: string } | null>(null);
  const lifted = lift && lift.situation === situation && canPlay(lift.key) ? lift.key : null;

  const { drag, start, justDragged } = usePointerDrag<K, K, T>({
    pick: (key) => key,
    resolve(x, y, key) {
      const el = document.elementFromPoint(x, y);
      return el && canPlay(key) ? resolve(el, key) : null;
    },
    drop(target, key) {
      // The turn may have ended while dragging.
      if (!canPlay(key)) return;
      setLift(null);
      drop(target, key);
    },
  });

  function playLifted() {
    if (lifted !== null && play(lifted) !== false) setLift(null);
  }

  return {
    /** The card lifted by a tap. */
    lifted,
    /** The card dragged, or else the one lifted. */
    active: drag?.item ?? lifted,
    drag,
    lift: (key: K | null) => setLift(key === null ? null : { key, situation }),
    /** Events of a card of the hand. */
    cardEvents: (key: K) => ({
      onPointerDown: (e: PointerEvent) => {
        if (canPlay(key)) start(e, key);
      },
      onClick: () => {
        if (justDragged() || !canPlay(key)) return;
        if (lifted === key) playLifted();
        else setLift({ key, situation });
      },
    }),
    cardClass: (key: K) =>
      `${canPlay(key) ? 'card-grab' : ''} ${lifted === key ? 'lifted' : ''} ${drag?.item === key ? 'card-dragged' : ''}`,
    /** Events of the table: a tap plays the lifted card, unless it's on something with its own action. */
    tableEvents: {
      onClick: (e: MouseEvent) => {
        if (!(e.target as Element).closest('button')) playLifted();
      },
    },
    tableClass: drag ? `card-drop ${drag.target !== null ? 'over' : ''}` : '',
  };
}

/** How to play a card, below the hand. */
export function PlayHint({ show }: { show: boolean }) {
  return (
    <p className={`hint card-play-hint ${show ? '' : 'off'}`} aria-hidden={!show}>
      {t`Tap a card to lift it, then tap it again or drag it onto the table to play it.`}
    </p>
  );
}

/** The dragged card, under the pointer. */
export function DragGhost({ at, children }: { at: { x: number; y: number }; children: ReactNode }) {
  return (
    <div className="card-ghost" style={{ left: at.x, top: at.y }} aria-hidden>
      {children}
    </div>
  );
}
