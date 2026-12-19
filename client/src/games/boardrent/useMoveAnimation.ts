import { BOARD_RENT_SQUARES, type BoardRentEvent, type BoardRentView } from '@veroplay/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { DICE_ROLL_MS } from '../../components/dice';
import { walkPath } from './geometry';
import { BOARD_RENT_JUMP_MS, BOARD_RENT_STEP_MS } from './timing';

type CardEvent = Extract<BoardRentEvent, { kind: 'card' }>;
type PaymentEvent = Extract<BoardRentEvent, { kind: 'rent' | 'tax' | 'freed' }>;

/** Something shown on its own before the game goes on: a drawn card, or money paid. */
export interface BoardRentNotice {
  id: number;
  event: CardEvent | PaymentEvent;
}

type Step = { to: number; jump: boolean } | { card: BoardRentNotice };

/** Cards and taxes are shown to everyone, a rent to who pays it and who gets it. */
function noticeOf({ id, event }: BoardRentView['log'][number], me: number): BoardRentNotice | null {
  if (event.kind === 'card' || event.kind === 'tax') return { id, event };
  if (event.kind === 'rent') return event.player === me || event.to === me ? { id, event } : null;
  return event.kind === 'freed' && event.how === 'fee' && event.player === me ? { id, event } : null;
}

/**
 * What the pawn does after a roll: one square at a time for the dice, then
 * straight where a card sends, after showing the card.
 */
function stepsOf({ move, log }: BoardRentView): Step[] {
  if (!move) return [];
  const roll = log.findLastIndex((l) => l.event.kind === 'roll');
  const cards = log.slice(roll + 1).flatMap(({ id, event }) => (event.kind === 'card' ? [{ id, event }] : []));
  return move.hops.flatMap(({ to, walk }, i): Step[] => {
    const steps: Step[] =
      walk && i === 0 ? walkPath(move.from, to).map((sq) => ({ to: sq, jump: false })) : [{ to, jump: true }];
    const card = BOARD_RENT_SQUARES[to].kind === 'card' ? cards.shift() : undefined;
    return card ? [...steps, { card }] : steps;
  });
}

/**
 * Plays the last roll: the dice tumble, then the pawn walks, stopping at each
 * card. Meanwhile `settled` is the table as it was before, so money and
 * messages don't tell the outcome early; `pos` is where each pawn is shown.
 * `notice` stays until `dismiss` is called.
 */
export function useMoveAnimation(view: BoardRentView) {
  const [seen, setSeen] = useState({ rolls: view.rolls, step: Number.POSITIVE_INFINITY });
  /** Last event already shown as a notice. */
  const [noticed, setNoticed] = useState(view.seq);
  const fresh = view.rolls !== seen.rolls;
  const rolling = view.rolls > seen.rolls;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a move changes only with a roll
  const steps = useMemo(() => stepsOf(view), [view.rolls]);

  useEffect(() => {
    if (!rolling) return;
    // Two dice: thrown, then the second one settles.
    playSound('dice');
    playSound('dice', DICE_ROLL_MS / 2, 0.7);
  }, [rolling, view.rolls]);
  useEffect(() => {
    if (!fresh) return;
    // A new game (rematch): nothing to play.
    if (!rolling) {
      setSeen({ rolls: view.rolls, step: Number.POSITIVE_INFINITY });
      setNoticed(view.seq);
      return;
    }
    const id = setTimeout(() => setSeen({ rolls: view.rolls, step: 0 }), DICE_ROLL_MS);
    return () => clearTimeout(id);
  }, [fresh, rolling, view.rolls, view.seq]);

  const step = !fresh && seen.step < steps.length ? steps[seen.step] : null;
  useEffect(() => {
    if (!step || 'card' in step) return;
    const { jump } = step;
    const id = setTimeout(
      () => {
        playSound(jump ? 'swish' : 'step', 0, jump ? 0.7 : 0.5);
        setSeen((s) => ({ ...s, step: s.step + 1 }));
      },
      jump ? BOARD_RENT_JUMP_MS : BOARD_RENT_STEP_MS,
    );
    return () => clearTimeout(id);
  }, [step]);

  const moving = fresh || step !== null;
  let notice: BoardRentNotice | null = null;
  if (step && 'card' in step) notice = step.card;
  // Once the pawn has stopped; when the game is over, the end screen says it all.
  else if (!moving && view.phase !== 'over') {
    for (const entry of view.log) if (!notice && entry.id > noticed) notice = noticeOf(entry, view.me);
  }
  const dismiss = () => {
    if (!notice) return;
    setNoticed(notice.id);
    if (step) setSeen((s) => ({ ...s, step: s.step + 1 }));
  };

  const before = useRef(view);
  useEffect(() => {
    if (!moving) before.current = view;
  }, [moving, view]);
  const settled = moving ? before.current : view;

  const pos = view.pos.map((p, i) => {
    if (!moving || i !== view.move?.player) return p;
    const last = rolling ? undefined : steps.slice(0, seen.step).findLast((s) => 'to' in s);
    return last?.to ?? view.move.from;
  });
  return { rolling, busy: moving || notice !== null, settled, pos, notice, dismiss };
}
