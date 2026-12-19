import type { BoardRentView } from '@veroplay/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { DICE_ROLL_MS } from '../../components/dice';
import { walkPath } from './geometry';
import { BOARD_RENT_JUMP_MS, BOARD_RENT_STEP_MS } from './timing';

interface Step {
  to: number;
  jump: boolean;
}

/** The squares the pawn shows after a roll: one by one for the dice, then straight where a card sends. */
function stepsOf(move: BoardRentView['move']): Step[] {
  if (!move) return [];
  return move.hops.flatMap(({ to, walk }, i): Step[] =>
    walk && i === 0 ? walkPath(move.from, to).map((sq) => ({ to: sq, jump: false })) : [{ to, jump: true }],
  );
}

/**
 * Plays the last roll: the dice tumble, then the pawn walks. Meanwhile
 * `settled` is the table as it was before, so money and messages don't tell
 * the outcome early; `pos` is where each pawn is shown.
 */
export function useMoveAnimation(view: BoardRentView) {
  const [seen, setSeen] = useState({ rolls: view.rolls, step: Number.POSITIVE_INFINITY });
  const fresh = view.rolls !== seen.rolls;
  const rolling = view.rolls > seen.rolls;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a move changes only with a roll
  const steps = useMemo(() => stepsOf(view.move), [view.rolls]);

  useEffect(() => {
    if (!fresh) return;
    // A new game (rematch): nothing to play.
    if (!rolling) {
      setSeen({ rolls: view.rolls, step: Number.POSITIVE_INFINITY });
      return;
    }
    playSound('dice');
    const id = setTimeout(() => setSeen({ rolls: view.rolls, step: 0 }), DICE_ROLL_MS);
    return () => clearTimeout(id);
  }, [fresh, rolling, view.rolls]);

  const walking = !fresh && seen.step < steps.length;
  useEffect(() => {
    if (!walking) return;
    const { jump } = steps[seen.step];
    const id = setTimeout(
      () => {
        playSound(jump ? 'swish' : 'step', 0, jump ? 0.7 : 0.5);
        setSeen((s) => ({ ...s, step: s.step + 1 }));
      },
      jump ? BOARD_RENT_JUMP_MS : BOARD_RENT_STEP_MS,
    );
    return () => clearTimeout(id);
  }, [walking, seen, steps]);

  const busy = rolling || walking;
  const before = useRef(view);
  useEffect(() => {
    if (!busy) before.current = view;
  }, [busy, view]);
  const settled = busy ? before.current : view;

  const pos = view.pos.map((p, i) => {
    if (!busy || i !== view.move?.player) return p;
    return rolling || seen.step === 0 ? view.move.from : steps[seen.step - 1].to;
  });
  return { rolling, busy, settled, pos };
}
