import { t, ph } from '@lingui/core/macro';
import { type OcaEffect, type OcaMove, type OcaState, type PlayerId } from '@veroplay/shared';
import { Bird, Hourglass, PartyPopper } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { playSound } from '../../audio';
import { RulesButton } from '../../components/RulesButton';
import { TurnBanner } from '../../components/TurnBanner';
import { OcaBoard, ocaSquareLabel, useOcaAnimation } from './OcaBoard';
import { OcaRules } from './OcaRules';

interface Props {
  state: OcaState;
  name: (id: PlayerId) => string;
  /** Players controlled from this device. */
  controls: (id: PlayerId) => boolean;
  /** The "you" player, for second-person messages. */
  you?: PlayerId;
  onMove: (move: OcaMove) => void;
  /** Called with true while a move is being shown (dice and walk). */
  onBusy?: (busy: boolean) => void;
}

/** Cells (of a 3×3 grid) with a pip, by face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <i className={`oca-die ${rolling ? 'rolling' : ''}`} role="img" aria-label={String(value)}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIPS[value].includes(i) ? 'pip' : ''} />
      ))}
    </i>
  );
}

/** Random faces changing quickly while the dice roll. */
function useTumble(rolling: boolean): [number, number] {
  const random = (): [number, number] => [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
  const [faces, setFaces] = useState(random);
  useEffect(() => {
    if (!rolling) return;
    playSound('dice');
    const id = setInterval(() => setFaces(random()), 80);
    return () => clearInterval(id);
  }, [rolling]);
  return faces;
}

/** One step of the last move, told in a few words. */
function effectText(e: OcaEffect, name: (i: number) => string): string {
  if (e.kind === 'rimbalzo') return t`Troppo lungo: rimbalza indietro dall'arrivo`;
  if (e.kind === 'arrivo') return t`Arrivo!`;
  if (e.kind === 'pozzo' && e.freed !== undefined) {
    return t`${ph({ square: ocaSquareLabel(e.square) })}: ${ph({ name: name(e.freed) })} è libero`;
  }
  return ocaSquareLabel(e.square);
}

/** Board, dice and messages: shared by local and online games. */
export function OcaTable({ state, name, controls, you, onMove, onBusy }: Props) {
  const { rolling, walking, shown } = useOcaAnimation(state);
  const busy = rolling || walking;
  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  const tumble = useTumble(rolling);

  const nameOf = (i: number) => name(state.players[i]);
  const isYou = (i: number) => state.players[i] === you;
  const current = state.winner === null ? state.players[state.turn] : null;
  const mine = current !== null && controls(current);
  const colorOf = (id: PlayerId) => `var(--oca-${state.players.indexOf(id)})`;
  const last = state.last;

  let status: ReactNode;
  if (state.winner !== null && !busy) {
    status = <>{isYou(state.winner) ? t`Hai vinto!` : t`Vince ${ph({ name: nameOf(state.winner) })}!`} <PartyPopper size={20} /></>;
  } else if (rolling) {
    status = t`I dadi rotolano…`;
  } else if (walking && last) {
    const total = last.dice[0] + last.dice[1];
    status = isYou(last.player) ? t`Hai fatto ${ph({ total })}` : t`${ph({ name: nameOf(last.player) })} ha fatto ${ph({ total })}`;
  } else {
    status = isYou(state.turn)
      ? t`Tocca a te: lancia i dadi`
      : mine
        ? t`${ph({ name: nameOf(state.turn) })}: lancia i dadi`
        : t`Tocca a ${ph({ name: nameOf(state.turn) })}…`;
  }

  // What the last move did, once the pawn has arrived.
  const notes: string[] = [];
  if (last && !busy) {
    const total = last.dice[0] + last.dice[1];
    notes.push(isYou(last.player) ? t`Hai fatto ${ph({ total })}` : t`${ph({ name: nameOf(last.player) })} ha fatto ${ph({ total })}`);
    for (const e of last.effects) notes.push(effectText(e, nameOf));
    for (const i of last.skipped) notes.push(t`${ph({ name: nameOf(i) })} salta il turno`);
  }

  const dice = rolling ? tumble : (last?.dice ?? [1, 1]);
  const canRoll = mine && !busy;
  const active = state.winner === null && !busy ? state.turn : busy && last ? last.player : null;

  return (
    <>
      <div className="turn-halo oca-halo" style={{ ['--turn-color' as string]: current ? colorOf(current) : undefined }}>
        <OcaBoard
          state={state}
          shown={shown}
          active={active}
          colorOf={(i) => i}
          labels={state.players.map((_, i) => (isYou(i) ? t`Tu` : nameOf(i).slice(0, 8)))}
        />
      </div>
      <div className="oca-controls card">
        <p className={`status with-icon ${state.winner !== null && !busy ? 'done' : ''}`}>{status}</p>
        <p className="oca-note" aria-live="polite">{notes.join(' · ')}</p>
        <div className="oca-players">
          {state.players.map((id, i) => (
            <span key={id} className={`c${i} ${i === state.turn && state.winner === null ? 'active' : ''}`}>
              {name(id)}
              {id === you && state.players.length > 1 && name(id) !== t`Tu` && <small>{t`(tu)`}</small>}
              {state.wait[i] > 0 && (
                <small className="with-icon" title={t`Turni da saltare`}>
                  <Hourglass size={12} /> {state.wait[i]}
                </small>
              )}
            </span>
          ))}
        </div>
        <div className="oca-roll">
          {/* As in Farkle, the dice themselves are tapped: no separate button. */}
          <div className="oca-dice-wrap">
            <button
              className={`oca-dice c${canRoll ? state.turn : (last?.player ?? state.turn)} ${canRoll ? 'ready' : ''} ${last ? '' : 'idle'}`}
              disabled={!canRoll}
              onClick={() => onMove({ type: 'roll' })}
              aria-label={canRoll ? t`Lancia i dadi` : t`Dadi: ${ph({ a: dice[0] })} e ${ph({ b: dice[1] })}`}
            >
              <Die value={dice[0]} rolling={rolling} />
              <Die value={dice[1]} rolling={rolling} />
            </button>
            <span className={`oca-roll-hint ${canRoll ? '' : 'off'}`}>{t`Tocca i dadi per lanciarli`}</span>
          </div>
          <RulesButton Rules={OcaRules} title={t`Gioco dell'Oca`} />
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
