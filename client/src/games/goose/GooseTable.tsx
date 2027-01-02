import { t, ph } from '@lingui/core/macro';
import { gooseOver, type GooseEffect, type GooseMove, type GooseState, type PlayerId } from '@veroplay/shared';
import { Bird, Handshake, Hourglass, PartyPopper } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';
import { useReportBusy } from '../../components/useEndShown';
import { DieFace, useTumble } from '../../components/dice';
import { GooseBoard, gooseSquareLabel, useGooseAnimation } from './GooseBoard';
import { Button } from '../../components/ui/Button';

interface Props {
  state: GooseState;
  name: (id: PlayerId) => string;
  /** Players controlled from this device. */
  controls: (id: PlayerId) => boolean;
  /** The "you" player, for second-person messages. */
  you?: PlayerId;
  onMove: (move: GooseMove) => void;
  /** Called with true while a move is being shown (dice and walk). */
  onBusy?: (busy: boolean) => void;
}

/** One step of the last move, told in a few words. */
function effectText(e: GooseEffect, name: (i: number) => string): string {
  if (e.kind === 'bounce') return t`Too far: bounces back off the finish`;
  if (e.kind === 'finish') return t`Finish!`;
  if (e.kind === 'well' && e.freed !== undefined) {
    return t`${ph({ square: gooseSquareLabel(e.square) })}: ${ph({ name: name(e.freed) })} is free`;
  }
  return gooseSquareLabel(e.square);
}

/** Board, dice and messages: shared by local and online games. */
export function GooseTable({ state, name, controls, you, onMove, onBusy }: Props) {
  const { rolling, walking, shown, reached, stop } = useGooseAnimation(state);
  const busy = rolling || walking;
  useReportBusy(busy, onBusy);
  const tumble = useTumble(rolling, 2);
  useEffect(() => {
    if (rolling) playSound('dice');
  }, [rolling]);

  const nameOf = (i: number) => name(state.players[i]);
  const isYou = (i: number) => state.players[i] === you;
  const over = gooseOver(state);
  const current = over ? null : state.players[state.turn];
  const mine = current !== null && controls(current);
  const colorOf = (id: PlayerId) => `var(--goose-${state.players.indexOf(id)})`;
  const last = state.last;

  let status: ReactNode;
  if (state.winner !== null && !busy) {
    status = (
      <>
        {isYou(state.winner) ? t`You won!` : t`${ph({ name: nameOf(state.winner) })} wins!`} <PartyPopper size={20} />
      </>
    );
  } else if (state.draw && !busy) {
    status = (
      <>
        {t`It's a draw!`} <Handshake size={20} />
      </>
    );
  } else if (rolling) {
    status = t`The dice are rolling…`;
  } else if (walking && last) {
    const total = last.dice[0] + last.dice[1];
    status = isYou(last.player)
      ? t`You rolled ${ph({ total })}`
      : t`${ph({ name: nameOf(last.player) })} rolled ${ph({ total })}`;
  } else {
    status = isYou(state.turn)
      ? t`Your turn: roll the dice`
      : mine
        ? t`${ph({ name: nameOf(state.turn) })}: roll the dice`
        : t`${ph({ name: nameOf(state.turn) })}'s turn…`;
  }

  // What the last move did, told in full once the pawn has arrived.
  const notes: string[] = [];
  if (last && !busy) {
    const total = last.dice[0] + last.dice[1];
    notes.push(
      isYou(last.player)
        ? t`You rolled ${ph({ total })}`
        : t`${ph({ name: nameOf(last.player) })} rolled ${ph({ total })}`,
    );
    for (const e of last.effects) notes.push(effectText(e, nameOf));
    for (const i of last.skipped) notes.push(t`${ph({ name: nameOf(i) })} misses a turn`);
  }

  // While it walks, only the squares reached so far: they explain why it goes on.
  for (const e of reached) notes.push(effectText(e, nameOf));

  const dice = rolling ? tumble : (last?.dice ?? [1, 1]);
  const canRoll = mine && !busy;
  const active = !over && !busy ? state.turn : busy && last ? last.player : null;

  return (
    <>
      <Seats
        seats={state.players.map((id, i) => ({
          id,
          color: colorOf(id),
          active: i === state.turn && !over,
          out: state.out?.[i],
          won: i === state.winner && !busy,
          value: (
            <>
              {shown[i]}
              {state.wait[i] > 0 && (
                <>
                  {' '}
                  <Hourglass size={12} aria-label={t`Turns to miss`} /> {state.wait[i]}
                </>
              )}
            </>
          ),
          valueLabel: t`Square`,
        }))}
        name={name}
        you={you}
      />
      <div className="goose-play">
        <div
          className="turn-halo goose-halo"
          style={{ ['--turn-color' as string]: current ? colorOf(current) : undefined }}
        >
          <GooseBoard
            state={state}
            shown={shown}
            stop={stop}
            active={active}
            colorOf={(i) => i}
            labels={state.players.map((_, i) => (isYou(i) ? t`You` : nameOf(i).slice(0, 8)))}
          />
        </div>
        <div className="goose-controls card">
          <p className={`status with-icon ${over && !busy ? 'done' : ''}`}>{status}</p>
          <p className="goose-note" aria-live="polite">
            {notes.join(' · ')}
          </p>
          <div className="goose-roll">
            {/* As in Farkle, the dice themselves are tapped: no separate button. */}
            <div className="goose-dice-wrap">
              <Button
                className={`goose-dice dice-roll tilted c${canRoll ? state.turn : (last?.player ?? state.turn)} ${canRoll ? 'ready' : busy ? '' : 'waiting'} ${last ? '' : 'idle'}`}
                disabled={!canRoll}
                onClick={() => onMove({ type: 'roll' })}
                aria-label={canRoll ? t`Roll the dice` : t`Dice: ${ph({ a: dice[0] })} and ${ph({ b: dice[1] })}`}
              >
                <DieFace value={dice[0]} rolling={rolling} tinted />
                <DieFace value={dice[1]} rolling={rolling} tinted />
              </Button>
              <span className={`dice-hint ${canRoll ? '' : 'off'}`}>{t`Tap the dice to roll them`}</span>
            </div>
          </div>
        </div>
      </div>
      <TurnBanner
        current={current}
        you={you}
        paused={busy}
        name={name}
        color={colorOf}
        icon={() => <Bird size={44} />}
      />
    </>
  );
}
