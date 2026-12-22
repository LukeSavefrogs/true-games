import { t, ph } from '@lingui/core/macro';
import { ludoLegalTokens, type LudoMove, type LudoState, type PlayerId } from '@veroplay/shared';
import { CircleDot, House, PartyPopper, Swords } from 'lucide-react';
import type { ReactNode } from 'react';
import { Seats } from '../../components/Seats';
import { TurnBanner } from '../../components/TurnBanner';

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
}

/** Board, die and messages: shared by local and online games. */
export function LudoTable({ state, name, controls, you, onMove }: Props) {
  const rolling = useRolling(state.rolls);
  const { tokens, moving } = useSteppedTokens(state.tokens);
  const current = state.winner === null ? state.players[state.turn] : null;
  const mine = current !== null && controls(current);
  const movable = mine && !rolling ? ludoLegalTokens(state) : [];
  const isYou = (i: number) => state.players[i] === you;
  const colorOf = (id: PlayerId) => `var(--ludo-${state.colors[state.players.indexOf(id)]})`;

  let note: ReactNode = '';
  const last = state.last;
  if (last && !rolling) {
    const p = { name: name(state.players[last.player]), value: last.value };
    const you2 = isYou(last.player);
    switch (last.event) {
      case 'nessuna-mossa':
        if (last.value === 6) {
          note = you2
            ? t`Hai fatto ${ph({ value: p.value })}: nessuna mossa possibile, ritira!`
            : t`${ph({ name: p.name })} ha fatto ${ph({ value: p.value })}: nessuna mossa possibile, ritira!`;
        } else {
          note = you2
            ? t`Hai fatto ${ph({ value: p.value })}: nessuna mossa possibile`
            : t`${ph({ name: p.name })} ha fatto ${ph({ value: p.value })}: nessuna mossa possibile`;
        }
        break;
      case 'tre-sei':
        note = you2 ? t`Tre 6 di fila: perdi il turno` : t`Tre 6 di fila: ${ph({ name: p.name })} perde il turno`;
        break;
      case 'mangiata':
        note = (
          <>
            {you2 ? t`Hai mangiato una pedina!` : t`${ph({ name: p.name })} ha mangiato una pedina!`}{' '}
            <Swords size={16} />
          </>
        );
        break;
      case 'arrivata':
        note = (
          <>
            {you2 ? t`Una tua pedina è arrivata a casa` : t`Una pedina di ${ph({ name: p.name })} è arrivata a casa`}{' '}
            <House size={16} />
          </>
        );
        break;
      case 'uscita':
        note = you2 ? t`Esci dalla base` : t`${ph({ name: p.name })} esce dalla base`;
        break;
      default:
        if (state.dice === null && last.value === 6 && last.player === state.turn) {
          note = you2 ? t`Hai fatto 6: ritira!` : t`${ph({ name: p.name })} ha fatto 6: ritira!`;
        }
    }
  }

  let status: ReactNode;
  if (state.winner !== null) {
    status = (
      <>
        {isYou(state.winner) ? t`Hai vinto!` : t`Vince ${ph({ name: name(state.players[state.winner]) })}!`}{' '}
        <PartyPopper size={20} />
      </>
    );
  } else if (rolling) {
    status = t`Il dado gira…`;
  } else {
    const turn = state.turn;
    const action = state.dice === null ? t`tira il dado` : t`scegli una pedina`;
    status = isYou(turn)
      ? t`Tocca a te: ${action}`
      : mine
        ? t`${ph({ name: name(state.players[turn]) })}: ${action}`
        : t`Tocca a ${ph({ name: name(state.players[turn]) })}…`;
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
          active: i === state.turn && state.winner === null,
          won: i === state.winner,
          value: `${state.tokens[i].filter((p) => p === 56).length}/4`,
          valueLabel: t`Pedine a casa`,
        }))}
        name={name}
        you={you}
      />
      <div className="ludo-play">
        <p className={`status with-icon ${state.winner !== null ? 'done' : ''}`}>{status}</p>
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
            {t`Tocca il dado per lanciarlo`}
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
