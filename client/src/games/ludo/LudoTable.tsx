import { ludoLegalTokens, type LudoMove, type LudoState, type PlayerId } from '@veroplay/shared';
import { CircleDot, House, PartyPopper, Swords } from 'lucide-react';
import type { ReactNode } from 'react';
import { TurnBanner } from '../../components/TurnBanner';
import { LudoBoard, LudoDice, useRolling } from './LudoBoard';

interface Props {
  state: LudoState;
  name: (id: PlayerId) => string;
  /** Giocatori che si comandano da questo dispositivo. */
  controls: (id: PlayerId) => boolean;
  /** Il giocatore "tu", per i messaggi in seconda persona. */
  you?: PlayerId;
  onMove: (move: LudoMove) => void;
}

/** Tabellone, dado e messaggi: comune a partite locali e online. */
export function LudoTable({ state, name, controls, you, onMove }: Props) {
  const rolling = useRolling(state.rolls);
  const current = state.winner === null ? state.players[state.turn] : null;
  const mine = current !== null && controls(current);
  const movable = mine && !rolling ? ludoLegalTokens(state) : [];
  const who = (i: number) => (state.players[i] === you ? 'Tu' : name(state.players[i]));
  const isYou = (i: number) => state.players[i] === you;
  const colorOf = (id: PlayerId) => `var(--ludo-${state.colors[state.players.indexOf(id)]})`;

  let note: ReactNode = '';
  const last = state.last;
  if (last && !rolling) {
    const p = who(last.player);
    const you2 = isYou(last.player);
    switch (last.event) {
      case 'nessuna-mossa':
        note = `${p} ${you2 ? 'hai' : 'ha'} fatto ${last.value}: nessuna mossa possibile${last.value === 6 ? ', ritira!' : ''}`;
        break;
      case 'tre-sei':
        note = `Tre 6 di fila: ${you2 ? 'perdi' : `${p} perde`} il turno`;
        break;
      case 'mangiata':
        note = <>{p} {you2 ? 'hai' : 'ha'} mangiato una pedina! <Swords size={16} /></>;
        break;
      case 'arrivata':
        note = <>{you2 ? 'Una tua pedina' : `Una pedina di ${p}`} è arrivata a casa <House size={16} /></>;
        break;
      case 'uscita':
        note = `${p} ${you2 ? 'esci' : 'esce'} dalla base`;
        break;
      default:
        if (state.dice === null && last.value === 6 && last.player === state.turn) {
          note = you2 ? 'Hai fatto 6: ritira!' : `${p} ha fatto 6: ritira!`;
        }
    }
  }

  let status: ReactNode;
  if (state.winner !== null) {
    status = <>{isYou(state.winner) ? 'Hai vinto!' : `Vince ${name(state.players[state.winner])}!`} <PartyPopper size={20} /></>;
  } else if (rolling) {
    status = 'Il dado gira…';
  } else {
    const t = state.turn;
    const action = state.dice === null ? 'tira il dado' : 'scegli una pedina';
    status = isYou(t)
      ? `Tocca a te: ${action}`
      : mine
        ? `${name(state.players[t])}: ${action}`
        : `Tocca a ${name(state.players[t])}…`;
  }

  // Finché nessuno ritira, il dado mostra l'ultimo valore (col colore di chi l'ha tirato).
  const fromLast = state.dice === null && !rolling && last !== null;
  const diceValue = fromLast ? last.value : state.dice;
  const diceColor = state.colors[fromLast ? last.player : state.turn];

  return (
    <>
      <div className="ludo-players">
        {state.players.map((id, i) => (
          <span key={id} className={`c${state.colors[i]} ${i === state.turn && state.winner === null ? 'active' : ''}`}>
            {name(id)}
            {id === you && state.players.length > 1 && name(id) !== 'Tu' && <small>(tu)</small>}
            <small>{state.tokens[i].filter((p) => p === 56).length}/4</small>
          </span>
        ))}
      </div>
      <p className={`status with-icon ${state.winner !== null ? 'done' : ''}`}>{status}</p>
      <div className="ludo-panel">
        <LudoDice
          value={diceValue}
          rolling={rolling}
          color={diceColor}
          canRoll={mine && state.dice === null && !rolling}
          onRoll={() => onMove({ type: 'roll' })}
        />
      </div>
      <p className="ludo-note with-icon">{note}</p>
      <div className="turn-halo" style={{ ['--turn-color' as string]: current ? colorOf(current) : undefined }}>
        <LudoBoard state={state} movable={movable} onToken={(token) => onMove({ type: 'move', token })} />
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
