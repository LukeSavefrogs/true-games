import { t, ph } from '@lingui/core/macro';
import { ludoLegalTokens, ludoOver, type LudoMove, type LudoState, type PlayerId } from '@veroplay/shared';
import { CircleDot, Handshake, House, PartyPopper, Swords } from 'lucide-react';
import type { ReactNode } from 'react';
import { Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';
import { useReportBusy } from '../../components/useEndShown';
import { useRolling } from '../../components/dice';
import { LudoBoard, LudoDice, useSteppedTokens } from './LudoBoard';

interface Props {
  state: LudoState;
  name: (id: PlayerId) => string;
  /** Players controlled from this device. */
  controls: (id: PlayerId) => boolean;
  /** The "you" player, for second-person messages. */
  you?: PlayerId;
  onMove: (move: LudoMove) => void;
  /** Called with true while a move is being shown (die and walk). */
  onBusy?: (busy: boolean) => void;
}

/** Board, die and messages: shared by local and online games. */
export function LudoTable({ state, name, controls, you, onMove, onBusy }: Props) {
  const rolling = useRolling(state.rolls);
  const { tokens, moving } = useSteppedTokens(state.tokens);
  const busy = rolling || moving;
  useReportBusy(busy, onBusy);
  // The winner is told once the last pawn is home.
  const ending = state.winner !== null && busy;
  const over = ludoOver(state);
  const current = over ? null : state.players[state.turn];
  const mine = current !== null && controls(current);
  const movable = mine && !rolling ? ludoLegalTokens(state) : [];
  const isYou = (i: number) => state.players[i] === you;
  const colorOf = (id: PlayerId) => `var(--ludo-${state.colors[state.players.indexOf(id)]})`;

  let note: ReactNode = '';
  const last = state.last;
  if (last && !rolling && !ending) {
    const p = { name: name(state.players[last.player]), value: last.value };
    const you2 = isYou(last.player);
    switch (last.event) {
      case 'no-move':
        if (last.value === 6) {
          note = you2
            ? t`You rolled ${ph({ value: p.value })}: no move possible, roll again!`
            : t`${ph({ name: p.name })} rolled ${ph({ value: p.value })}: no move possible, roll again!`;
        } else {
          note = you2
            ? t`You rolled ${ph({ value: p.value })}: no move possible`
            : t`${ph({ name: p.name })} rolled ${ph({ value: p.value })}: no move possible`;
        }
        break;
      case 'three-sixes':
        note = you2
          ? t`Three 6s in a row: you lose your turn`
          : t`Three 6s in a row: ${ph({ name: p.name })} loses the turn`;
        break;
      case 'capture':
        note = (
          <>
            {you2 ? t`You captured a pawn!` : t`${ph({ name: p.name })} captured a pawn!`} <Swords size={16} />
          </>
        );
        break;
      case 'home':
        note = (
          <>
            {you2 ? t`One of your pawns reached home` : t`One of ${ph({ name: p.name })}'s pawns reached home`}{' '}
            <House size={16} />
          </>
        );
        break;
      case 'exit':
        note = you2 ? t`You leave the base` : t`${ph({ name: p.name })} leaves the base`;
        break;
      default:
        if (state.dice === null && last.value === 6 && last.player === state.turn) {
          note = you2 ? t`You rolled a 6: roll again!` : t`${ph({ name: p.name })} rolled a 6: roll again!`;
        }
    }
  }

  let status: ReactNode;
  if (state.winner !== null && !ending) {
    status = (
      <>
        {isYou(state.winner) ? t`You won!` : t`${ph({ name: name(state.players[state.winner]) })} wins!`}{' '}
        <PartyPopper size={20} />
      </>
    );
  } else if (state.draw && !busy) {
    status = (
      <>
        {t`It's a draw!`} <Handshake size={20} />
      </>
    );
  } else if (rolling) {
    status = t`The die is rolling…`;
  } else if (ending) {
    status = isYou(state.turn) ? t`Your turn` : t`${ph({ name: name(state.players[state.turn]) })}'s turn…`;
  } else {
    const turn = state.turn;
    const action = state.dice === null ? t`roll the die` : t`choose a pawn`;
    status = isYou(turn)
      ? t`Your turn: ${action}`
      : mine
        ? t`${ph({ name: name(state.players[turn]) })}: ${action}`
        : t`${ph({ name: name(state.players[turn]) })}'s turn…`;
  }

  // Until someone rolls again, the die shows the last value (in the color of who rolled it).
  const fromLast = state.dice === null && !rolling && last !== null;
  const diceValue = fromLast ? last.value : state.dice;
  const diceColor = state.colors[fromLast ? last.player : state.turn];
  // No roll while a pawn is still walking to its square.
  const canRoll = mine && state.dice === null && !rolling && !moving;

  return (
    <>
      <Seats
        seats={state.players.map((id, i) => ({
          id,
          color: colorOf(id),
          active: i === state.turn && !over,
          out: state.out?.[i],
          won: i === state.winner && !ending,
          value: `${tokens[i].filter((p) => p === 56).length}/4`,
          valueLabel: t`Pawns home`,
        }))}
        name={name}
        you={you}
      />
      <div className="ludo-play">
        <p className={`status with-icon ${over && !ending ? 'done' : ''}`}>{status}</p>
        <p className="ludo-note with-icon">{note}</p>
        <div className="turn-halo" style={{ ['--turn-color' as string]: current ? colorOf(current) : undefined }}>
          <LudoBoard
            state={state}
            tokens={tokens}
            movable={movable}
            onToken={(token) => onMove({ type: 'move', token })}
          />
        </div>
        {/* Below the board, within thumb reach on phones; beside it on computers. */}
        <div className="ludo-panel">
          <LudoDice
            value={diceValue}
            rolling={rolling}
            color={diceColor}
            canRoll={canRoll}
            waiting={!mine}
            onRoll={() => onMove({ type: 'roll' })}
          />
          <p className={`dice-hint ${canRoll ? '' : 'off'}`} aria-hidden="true">
            {t`Tap the die to roll it`}
          </p>
        </div>
      </div>
      <TurnBanner
        current={current}
        you={you}
        paused={rolling}
        name={name}
        color={colorOf}
        icon={() => <CircleDot size={44} />}
      />
    </>
  );
}
