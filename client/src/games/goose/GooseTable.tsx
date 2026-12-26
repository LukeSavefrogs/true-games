import { t, ph } from '@lingui/core/macro';
import type { GooseMove, GooseState, GooseStatus, PlayerId } from '@veroplay/shared';
import { Bird, Hourglass, PartyPopper } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';
import { DieFace, useTumble } from '../../components/dice';
import { DRAWINGS } from './boards/art';
import { GooseBoard, useGooseAnimation } from './GooseBoard';
import { gooseEffectText, gooseKindText, type ThemedKind } from './names';
import { useShownBoard } from './shownBoard';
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

/** What a player carries: protection, map, next roll, or what holds them. */
function Status({ status }: { status: GooseStatus | undefined }) {
  if (!status) return null;
  const kinds: ThemedKind[] = [];
  if (status.shield) kinds.push('shield');
  if (status.map) kinds.push('map');
  if (status.next) kinds.push(status.next);
  if (status.trap) kinds.push(status.trap.kind);
  return kinds.map((kind) => {
    const Icon = DRAWINGS[kind]!;
    const { name, rule } = gooseKindText(kind);
    const label = kind === 'shield' ? t`Protected from the next penalty` : `${name}: ${rule}`;
    return (
      <span key={kind} className="goose-status" role="img" aria-label={label} title={label}>
        <Icon width="16" height="16" />
      </span>
    );
  });
}

/** Board, dice and messages: shared by local and online games. */
export function GooseTable({ state, name, controls, you, onMove, onBusy }: Props) {
  const { rolling, walking, shown, ghost } = useGooseAnimation(state);
  const busy = rolling || walking;
  useShownBoard(state.board ?? 'classic');
  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  const tumble = useTumble(rolling, state.last?.dice.length ?? 2);
  useEffect(() => {
    if (rolling) playSound('dice');
  }, [rolling]);

  const nameOf = (i: number) => name(state.players[i]);
  const isYou = (i: number) => state.players[i] === you;
  const current = state.winner === null ? state.players[state.turn] : null;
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
  } else if (rolling) {
    status = t`The dice are rolling…`;
  } else if (walking && last) {
    const total = last.total ?? last.dice.reduce((a, b) => a + b, 0);
    status = isYou(last.player)
      ? t`You rolled ${ph({ total })}`
      : t`${ph({ name: nameOf(last.player) })} rolled ${ph({ total })}`;
  } else {
    status = isYou(state.turn)
      ? state.again
        ? t`Roll again!`
        : t`Your turn: roll the dice`
      : mine
        ? t`${ph({ name: nameOf(state.turn) })}: roll the dice`
        : t`${ph({ name: nameOf(state.turn) })}'s turn…`;
  }

  // What the last move did, once the pawn has arrived.
  const notes: string[] = [];
  if (last && !busy) {
    const total = last.total ?? last.dice.reduce((a, b) => a + b, 0);
    notes.push(
      isYou(last.player)
        ? t`You rolled ${ph({ total })}`
        : t`${ph({ name: nameOf(last.player) })} rolled ${ph({ total })}`,
    );
    for (const e of last.effects) notes.push(gooseEffectText(e, state.board ?? 'classic', nameOf));
    for (const i of last.scared ?? []) notes.push(t`${ph({ name: nameOf(i) })} meets the ghost`);
    for (const i of last.skipped) notes.push(t`${ph({ name: nameOf(i) })} misses a turn`);
  }

  const dice = rolling ? tumble : (last?.dice ?? [1, 1]);
  const canRoll = mine && !busy;
  const active = state.winner === null && !busy ? state.turn : busy && last ? last.player : null;

  return (
    <>
      <Seats
        seats={state.players.map((id, i) => ({
          id,
          color: colorOf(id),
          active: i === state.turn && state.winner === null,
          won: i === state.winner,
          value: (
            <>
              {shown[i]}
              {state.wait[i] > 0 && (
                <>
                  {' '}
                  <Hourglass size={12} aria-label={t`Turns to miss`} /> {state.wait[i]}
                </>
              )}
              <Status status={state.status?.[i]} />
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
            ghost={ghost}
            active={active}
            colorOf={(i) => i}
            labels={state.players.map((_, i) => (isYou(i) ? t`You` : nameOf(i).slice(0, 8)))}
          />
        </div>
        <div className="goose-controls card">
          <p className={`status with-icon ${state.winner !== null && !busy ? 'done' : ''}`}>{status}</p>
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
                aria-label={canRoll ? t`Roll the dice` : t`Dice: ${ph({ dice: dice.join(', ') })}`}
              >
                {dice.map((value, i) => (
                  <DieFace key={i} value={value} rolling={rolling} tinted />
                ))}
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
