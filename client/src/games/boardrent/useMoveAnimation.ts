import { BOARD_RENT_JAIL, BOARD_RENT_SQUARES, type BoardRentEvent, type BoardRentView } from '@veroplay/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DICE_ROLL_MS } from '../../components/dice';
import { walkPath } from './geometry';
import { playThemeSound, type BoardRentSounds } from './sounds';
import { BOARD_RENT_JUMP_MS, BOARD_RENT_STEP_MS } from './timing';

type CardEvent = Extract<BoardRentEvent, { kind: 'card' }>;
type PaymentEvent = Extract<BoardRentEvent, { kind: 'tax' | 'freed' }>;

/** Something shown on its own before the game goes on: a drawn card, or money paid. */
export interface BoardRentNotice {
  id: number;
  event: CardEvent | PaymentEvent;
}

type Step = { to: number; jump: boolean } | { notice: BoardRentNotice };

/** Cards and taxes are shown to everyone; rents have a banner of their own, which doesn't stop the game. */
function noticeOf({ id, event }: BoardRentView['log'][number], me: number): BoardRentNotice | null {
  if (event.kind === 'card' || event.kind === 'tax') return { id, event };
  return event.kind === 'freed' && event.how === 'fee' && event.player === me ? { id, event } : null;
}

/** The way out of the prison with the last roll (a double, or the fee of the last try). */
const freedBy = ({ log, move }: BoardRentView) =>
  log
    .slice(log.findLastIndex(({ event }) => event.kind === 'roll' || event.kind === 'stuck') + 1)
    .find(({ event }) => event.kind === 'freed' && event.player === move?.player);

/**
 * What happens after a roll: the prison fee is paid, then the pawn goes one
 * square at a time for the dice and straight where a card sends, after showing
 * the card.
 */
function stepsOf(view: BoardRentView): Step[] {
  const { move, log, me, phase } = view;
  if (!move) return [];
  const freed = phase === 'over' ? undefined : freedBy(view);
  const fee = freed && noticeOf(freed, me);
  const roll = log.findLastIndex((l) => l.event.kind === 'roll');
  const cards = log.slice(roll + 1).flatMap(({ id, event }) => (event.kind === 'card' ? [{ id, event }] : []));
  const hops = move.hops.flatMap(({ to, walk }, i): Step[] => {
    const steps: Step[] =
      walk && i === 0 ? walkPath(move.from, to).map((sq) => ({ to: sq, jump: false })) : [{ to, jump: true }];
    const card = BOARD_RENT_SQUARES[to].kind === 'card' ? cards.shift() : undefined;
    return card ? [...steps, { notice: card }] : steps;
  });
  return fee ? [{ notice: fee }, ...hops] : hops;
}

/**
 * Plays the last roll: the dice tumble, then the pawn walks, stopping at each
 * card. Meanwhile `settled` is the table as it was before, so money and
 * messages don't tell the outcome early, except for the way out of the prison,
 * which comes before the pawn moves; `pos` is where each pawn is shown.
 * `notice` stays until `dismiss` is called.
 */
export function useMoveAnimation(view: BoardRentView, sounds: BoardRentSounds) {
  const [seen, setSeen] = useState({ rolls: view.rolls, step: Number.POSITIVE_INFINITY });
  /** Last event already shown as a notice. */
  const [noticed, setNoticed] = useState(view.seq);
  const fresh = view.rolls !== seen.rolls;
  const rolling = view.rolls > seen.rolls;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a move changes only with a roll, or goes on once the prison fee is raised
  const steps = useMemo(() => stepsOf(view), [view.rolls, view.move?.hops.length]);

  useEffect(() => {
    if (!rolling) return;
    // Two dice: thrown, then the second one settles.
    playThemeSound(sounds.dice);
    playThemeSound(sounds.dice, DICE_ROLL_MS / 2, 0.7);
  }, [rolling, view.rolls, sounds]);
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
    if (!step || 'notice' in step) return;
    const { jump, to } = step;
    const id = setTimeout(
      () => {
        // Sent to the prison: its own sound comes right now, with the news.
        if (!jump) playThemeSound(sounds.step);
        else if (to !== BOARD_RENT_JAIL) playThemeSound(sounds.jump);
        setSeen((s) => ({ ...s, step: s.step + 1 }));
      },
      jump ? BOARD_RENT_JUMP_MS : BOARD_RENT_STEP_MS,
    );
    return () => clearTimeout(id);
  }, [step, sounds]);

  const moving = fresh || step !== null;
  let notice: BoardRentNotice | null = null;
  if (step && 'notice' in step) notice = step.notice;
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
  // The pawn is on its way: out of the prison, and the fee is paid.
  const walking = moving && !fresh && !(seen.step === 0 && step && 'notice' in step);
  const settled = useMemo(() => {
    if (!moving) return view;
    const held = before.current;
    const { move } = view;
    if (!walking || !move) return held;
    const freed = freedBy(view);
    if (!freed || freed.id <= held.seq) return { ...held, cash: move.cash };
    return {
      ...held,
      cash: move.cash,
      jail: held.jail.map((tries, i) => (i === move.player ? 0 : tries)),
      // Only up to there: what follows is told once the pawn stops.
      log: view.log.filter((l) => l.id <= freed.id),
      seq: freed.id,
    };
  }, [moving, walking, view]);

  const pos = view.pos.map((p, i) => {
    if (!moving || i !== view.move?.player) return p;
    const last = rolling ? undefined : steps.slice(0, seen.step).findLast((s) => 'to' in s);
    return last?.to ?? view.move.from;
  });
  return { rolling, busy: moving || notice !== null, settled, pos, notice, dismiss };
}
