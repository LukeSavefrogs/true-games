import { t, ph } from '@lingui/core/macro';
import { OCA_GOAL, OCA_SQUARES, type OcaKind, type OcaState } from '@veroplay/shared';
import { useEffect, useState, type ComponentType, type SVGProps } from 'react';
import Bridge from '~icons/noto/bridge-at-night';
import Bucket from '~icons/noto/bucket';
import Chains from '~icons/noto/chains';
import Cyclone from '~icons/noto/cyclone';
import Forward from '~icons/noto/fast-forward-button';
import Reverse from '~icons/noto/fast-reverse-button';
import Goose from '~icons/noto/goose';
import Inn from '~icons/noto/beer-mug';
import Skull from '~icons/noto/skull';
import Trophy from '~icons/noto/trophy';
import { playSound } from '../../audio';
import { OCA_CELLS, ocaCenter } from './geometry';
import './oca.css';

/** Duration of the dice animation. */
export const OCA_DICE_MS = 650;
/** One square of the walk; a jump (bridge, ladder…) takes longer. */
const STEP_MS = 170;
const JUMP_MS = 480;

/** Time a winning move takes to show (dice, walk with a goose, a bounce). */
export const OCA_MOVE_MS = OCA_DICE_MS + 16 * STEP_MS + JUMP_MS;

const ICONS: Partial<Record<OcaKind, ComponentType<SVGProps<SVGSVGElement>>>> = {
  oca: Goose,
  ponte: Bridge,
  avanti: Forward,
  indietro: Reverse,
  labirinto: Cyclone,
  scheletro: Skull,
  locanda: Inn,
  prigione: Chains,
  pozzo: Bucket,
};

/** Long name of a special square (tooltip and rules). */
export function ocaSquareLabel(square: number): string {
  const sq = OCA_SQUARES[square];
  if (square === 0) return t`Partenza`;
  if (square === OCA_GOAL) return t`Arrivo`;
  if (!sq) return String(square);
  switch (sq.kind) {
    case 'oca':
      return t`Oca: raddoppia il lancio`;
    case 'ponte':
      return t`Ponte: vai alla casella ${ph({ to: sq.to })}`;
    case 'scala':
      return t`Scala: sali alla casella ${ph({ to: sq.to })}`;
    case 'avanti':
      return t`Avanti fino alla casella ${ph({ to: sq.to })}`;
    case 'indietro':
      return t`Indietro fino alla casella ${ph({ to: sq.to })}`;
    case 'labirinto':
      return t`Labirinto: torna alla casella ${ph({ to: sq.to })}`;
    case 'scheletro':
      return t`Scheletro: torna alla casella ${ph({ to: sq.to })}`;
    case 'locanda':
      return t`Locanda: fermo 1 turno`;
    case 'prigione':
      return t`Prigione: fermo ${ph({ n: sq.turns })} turni`;
    case 'pozzo':
      return t`Pozzo: fermo finché non arriva un altro giocatore`;
  }
}

/**
 * Plays the last move: the dice tumble, then the pawn walks square by
 * square (jumps glide). Returns where each pawn is shown meanwhile.
 */
export function useOcaAnimation(state: OcaState) {
  const [seen, setSeen] = useState({ rolls: state.rolls, step: Number.POSITIVE_INFINITY });
  const fresh = state.rolls !== seen.rolls;
  const rolling = fresh && state.rolls > seen.rolls && state.last !== null;
  const path = state.last?.path ?? [];

  useEffect(() => {
    if (!fresh) return;
    // A new game (rematch) or a state seen for the first time: nothing to play.
    if (!rolling) {
      setSeen({ rolls: state.rolls, step: Number.POSITIVE_INFINITY });
      return;
    }
    const id = setTimeout(() => setSeen({ rolls: state.rolls, step: 0 }), OCA_DICE_MS);
    return () => clearTimeout(id);
  }, [fresh, rolling, state.rolls]);

  const walking = !fresh && seen.step < path.length;
  useEffect(() => {
    if (!walking) return;
    const prev = seen.step === 0 ? state.last!.from : path[seen.step - 1];
    const jump = Math.abs(path[seen.step] - prev) > 1;
    const id = setTimeout(
      () => {
        playSound(jump ? 'swish' : 'step', 0, jump ? 0.7 : 0.5);
        setSeen((s) => ({ ...s, step: s.step + 1 }));
      },
      seen.step === 0 ? 0 : jump ? JUMP_MS : STEP_MS,
    );
    return () => clearTimeout(id);
  }, [walking, seen, path, state.last]);

  const shown = state.pos.map((p, i) => {
    const last = state.last;
    if (!last || i !== last.player || !(rolling || walking)) return p;
    return rolling || seen.step === 0 ? last.from : path[seen.step - 1];
  });
  return { rolling, walking, shown };
}

/** Pawns on the same square sit side by side. */
const OFFSETS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-0.17, 0], [0.17, 0]],
  3: [[-0.17, -0.14], [0.17, -0.14], [0, 0.16]],
  4: [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16], [0.17, 0.16]],
};

interface Props {
  state: OcaState;
  /** Square shown for each pawn (during the animation). */
  shown: number[];
  /** Pawn to highlight (whose turn it is), null for none. */
  active: number | null;
  colorOf: (player: number) => number;
}

export function OcaBoard({ state, shown, active, colorOf }: Props) {
  const track = OCA_CELLS.map((_, sq) => ocaCenter(sq).join(',')).join(' ');
  const ladders = Object.entries(OCA_SQUARES).flatMap(([from, sq]) =>
    sq.kind === 'scala' ? [{ from: ocaCenter(Number(from)), to: ocaCenter(sq.to) }] : [],
  );
  const groups = new Map<number, number[]>();
  shown.forEach((sq, i) => groups.set(sq, [...(groups.get(sq) ?? []), i]));

  return (
    <div className="oca-board">
      <svg viewBox="0 0 8 8" role="img" aria-label={t`Tabellone del Gioco dell'Oca`}>
        <rect width="8" height="8" rx="0.3" className="oca-bg" />
        <polyline points={track} className="oca-track" />
        {OCA_CELLS.map(([r, c], sq) => {
          const special = OCA_SQUARES[sq];
          const kind = sq === 0 ? 'start' : sq === OCA_GOAL ? 'goal' : (special?.kind ?? 'plain');
          const Icon = sq === OCA_GOAL ? Trophy : special ? ICONS[special.kind] : undefined;
          const to = special && 'to' in special && special.kind !== 'scala' ? special.to : null;
          return (
            <g key={sq} className={`oca-cell k-${kind}`}>
              <title>{ocaSquareLabel(sq)}</title>
              <rect x={c + 0.09} y={r + 0.09} width="0.82" height="0.82" rx="0.14" />
              {sq === 0 ? (
                <text x={c + 0.5} y={r + 0.53} className="oca-start">{t`Via`}</text>
              ) : (
                <text x={c + 0.16} y={r + 0.27} className="oca-num">{sq}</text>
              )}
              {Icon && <Icon x={c + 0.27} y={r + 0.27} width="0.46" height="0.46" aria-hidden="true" />}
              {to !== null && (
                <text x={c + 0.85} y={r + 0.83} className="oca-to">→{to}</text>
              )}
            </g>
          );
        })}
        {ladders.map(({ from: [x1, y1], to: [x2, y2] }, i) => {
          const len = Math.hypot(x2 - x1, y2 - y1);
          const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
          const rungs = Math.max(2, Math.round(len / 0.16));
          return (
            <g key={i} className="oca-ladder" transform={`translate(${x1} ${y1}) rotate(${angle})`}>
              <line x1="0" y1="-0.12" x2={len} y2="-0.12" />
              <line x1="0" y1="0.12" x2={len} y2="0.12" />
              {Array.from({ length: rungs }, (_, k) => {
                const x = ((k + 0.5) / rungs) * len;
                return <line key={k} x1={x} y1="-0.12" x2={x} y2="0.12" className="rung" />;
              })}
            </g>
          );
        })}
        {shown.map((sq, i) => {
          const group = groups.get(sq)!;
          const [dx, dy] = OFFSETS[Math.min(group.length, 4)][group.indexOf(i)];
          const [x, y] = ocaCenter(sq);
          return (
            <g
              key={i}
              className={`oca-pawn c${colorOf(i)} ${i === active ? 'active' : ''}`}
              style={{ transform: `translate(${x + dx}px, ${y + dy}px)` }}
            >
              <circle r={group.length > 1 ? 0.15 : 0.2} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
