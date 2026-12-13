import { ludoLegalTokens, type LudoMove, type LudoState, type PlayerId } from '@veroplay/shared';
import { CircleDot, House, PartyPopper, Swords } from 'lucide-react';
import type { ReactNode } from 'react';
import { TurnBanner } from '../../components/TurnBanner';
import { t } from '../../i18n';
import { LudoBoard, LudoDice, useRolling } from './LudoBoard';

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
            ? t('Hai fatto {value}: nessuna mossa possibile, ritira!', p)
            : t('{name} ha fatto {value}: nessuna mossa possibile, ritira!', p);
        } else {
          note = you2
            ? t('Hai fatto {value}: nessuna mossa possibile', p)
            : t('{name} ha fatto {value}: nessuna mossa possibile', p);
        }
        break;
      case 'tre-sei':
        note = you2 ? t('Tre 6 di fila: perdi il turno') : t('Tre 6 di fila: {name} perde il turno', p);
        break;
      case 'mangiata':
        note = <>{you2 ? t('Hai mangiato una pedina!') : t('{name} ha mangiato una pedina!', p)} <Swords size={16} /></>;
        break;
      case 'arrivata':
        note = <>{you2 ? t('Una tua pedina è arrivata a casa') : t('Una pedina di {name} è arrivata a casa', p)} <House size={16} /></>;
        break;
      case 'uscita':
        note = you2 ? t('Esci dalla base') : t('{name} esce dalla base', p);
        break;
      default:
        if (state.dice === null && last.value === 6 && last.player === state.turn) {
          note = you2 ? t('Hai fatto 6: ritira!') : t('{name} ha fatto 6: ritira!', p);
        }
    }
  }

  let status: ReactNode;
  if (state.winner !== null) {
    status = <>{isYou(state.winner) ? t('Hai vinto!') : t('Vince {name}!', { name: name(state.players[state.winner]) })} <PartyPopper size={20} /></>;
  } else if (rolling) {
    status = t('Il dado gira…');
  } else {
    const turn = state.turn;
    const action = state.dice === null ? t('tira il dado') : t('scegli una pedina');
    status = isYou(turn)
      ? t('Tocca a te: {action}', { action })
      : mine
        ? t('{name}: {action}', { name: name(state.players[turn]), action })
        : t('Tocca a {name}…', { name: name(state.players[turn]) });
  }

  // Until someone rolls again, the die shows the last value (in the color of who rolled it).
  const fromLast = state.dice === null && !rolling && last !== null;
  const diceValue = fromLast ? last.value : state.dice;
  const diceColor = state.colors[fromLast ? last.player : state.turn];

  return (
    <>
      <div className="ludo-players">
        {state.players.map((id, i) => (
          <span key={id} className={`c${state.colors[i]} ${i === state.turn && state.winner === null ? 'active' : ''}`}>
            {name(id)}
            {id === you && state.players.length > 1 && name(id) !== t('Tu') && <small>{t('(tu)')}</small>}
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
