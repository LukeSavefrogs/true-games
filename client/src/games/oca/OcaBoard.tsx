import { t, ph } from '@lingui/core/macro';
import { OCA_GOAL, OCA_SQUARES, type OcaKind, type OcaState } from '@veroplay/shared';
import { useEffect, useId, useState, type ComponentType, type SVGProps } from 'react';
import Bridge from '~icons/noto/bridge-at-night';
import Bucket from '~icons/noto/bucket';
import Chains from '~icons/noto/chains';
import Cyclone from '~icons/noto/cyclone';
import Forward from '~icons/noto/fast-forward-button';
import Reverse from '~icons/noto/fast-reverse-button';
import Goose from '~icons/noto/goose';
import Herb from '~icons/noto/herb';
import Inn from '~icons/noto/beer-mug';
import Skull from '~icons/noto/skull';
import { playSound } from '../../audio';
import { OCA_BAND, OCA_CELLS, OCA_GAP, OCA_H, OCA_ISLAND, OCA_TRACK, OCA_W, ocaCenter } from './geometry';
import './oca.css';

/** Duration of the dice animation. */
export const OCA_DICE_MS = 650;
/** One square of the walk; a jump (bridge, ladder…) takes longer. */
const STEP_MS = 300;
const JUMP_MS = 750;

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
      return sq.to > square ? t`Scala: sali alla casella ${ph({ to: sq.to })}` : t`Scala: scendi alla casella ${ph({ to: sq.to })}`;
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

/** Short name written on a special square, as on a printed board. */
function ocaCaption(kind: Exclude<OcaKind, 'scala'>): string {
  switch (kind) {
    case 'oca':
      return t`Oca`;
    case 'ponte':
      return t`Ponte`;
    case 'avanti':
      return t`Avanti`;
    case 'indietro':
      return t`Indietro`;
    case 'labirinto':
      return t`Labirinto`;
    case 'scheletro':
      return t`Scheletro`;
    case 'locanda':
      return t`Locanda`;
    case 'prigione':
      return t`Prigione`;
    case 'pozzo':
      return t`Pozzo`;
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

/** A small paper ribbon with the name of a special square. */
function Caption({ x, y, text }: { x: number; y: number; text: string }) {
  const w = text.length * 3 + 4;
  return (
    <g className="oca-caption">
      <rect x={x - w / 2} y={y - 3.4} width={w} height="6.8" rx="1.5" />
      <text x={x} y={y + 0.3}>{text}</text>
    </g>
  );
}

/** Pawns on the same square sit side by side. */
const OFFSETS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-5, 0], [5, 0]],
  3: [[-6, -2], [6, -2], [0, 4]],
  4: [[-6, -3], [6, -3], [-6, 4], [6, 4]],
};

/** A goose-shaped pawn, standing on (0, 0). */
function GoosePawn() {
  return (
    <>
      <ellipse cx="0" cy="0" rx="7.5" ry="2.4" className="oca-pawn-base" />
      <path d="M-8.5,-6.5 L-12,-9.5 L-7,-8.6 Z" className="oca-pawn-body" />
      <path d="M1.5,-7 C1,-11 1.6,-14.5 3.8,-16.5" className="oca-pawn-neck" />
      <ellipse cx="-1.5" cy="-5.3" rx="7.8" ry="4.6" className="oca-pawn-body" />
      <circle cx="4.4" cy="-17" r="2.9" className="oca-pawn-body" />
      <path d="M6.8,-18 L10.6,-16.7 L6.8,-15.4 Z" className="oca-pawn-beak" />
      <circle cx="5" cy="-17.6" r="0.75" className="oca-pawn-eye" />
    </>
  );
}

interface Props {
  state: OcaState;
  /** Square shown for each pawn (during the animation). */
  shown: number[];
  /** Pawn to highlight (whose turn it is), null for none. */
  active: number | null;
  colorOf: (player: number) => number;
  /** Short name over each pawn ("Tu", "CPU"…). */
  labels?: string[];
}

/** Soft watercolor patches on the paper: [cx, cy, rx, ry]. */
const WASHES: [number, number, number, number][] = [
  [40, 40, 60, 50],
  [OCA_W - 30, OCA_H - 50, 66, 56],
  [OCA_W - 36, 50, 56, 44],
  [36, OCA_H - 60, 50, 44],
];

export function OcaBoard({ state, shown, active, colorOf, labels }: Props) {
  const id = useId();
  const ladders = Object.entries(OCA_SQUARES).flatMap(([from, sq]) =>
    sq.kind === 'scala' && sq.to > Number(from) ? [{ from: ocaCenter(Number(from)), to: ocaCenter(sq.to) }] : [],
  );
  const groups = new Map<number, number[]>();
  shown.forEach((sq, i) => groups.set(sq, [...(groups.get(sq) ?? []), i]));
  const island = OCA_ISLAND;
  const ix = island.x + island.w / 2;

  return (
    <div className="oca-board">
      <svg viewBox={`0 0 ${OCA_W} ${OCA_H}`} role="img" aria-label={t`Tabellone del Gioco dell'Oca`}>
        {/* Soft watercolor patches in the corners. */}
        <defs>
          {[1, 2, 3].map((w) => (
            <radialGradient key={w} id={`${id}-w${w}`} className={`oca-wash w${w}`}>
              <stop offset="0" stopOpacity="1" />
              <stop offset="1" stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        {WASHES.map(([cx, cy, rx, ry], i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id}-w${(i % 3) + 1})`} className="oca-wash" />
        ))}
        {/* The light road between the turns, then the border of the track. */}
        <path d={OCA_TRACK} className="oca-road" style={{ strokeWidth: OCA_BAND + OCA_GAP + 1 }} />
        <path d={OCA_TRACK} className="oca-track" style={{ strokeWidth: OCA_BAND + 3 }} />
        {OCA_CELLS.map(({ d, c: [x, y] }, sq) => {
          const special = OCA_SQUARES[sq];
          const kind = sq === 0 ? 'start' : (special?.kind ?? 'plain');
          const Icon = special ? ICONS[special.kind] : undefined;
          const to = special && 'to' in special && special.kind !== 'scala' ? special.to : null;
          return (
            <g key={sq} className={`oca-cell k-${kind}`}>
              <title>{ocaSquareLabel(sq)}</title>
              <path d={d} />
              {sq === 0 ? (
                <text x={x} y={y + 0.5} className="oca-start">{t`Via`}</text>
              ) : Icon && special && special.kind !== 'scala' ? (
                <>
                  <Icon x={x - 7.5} y={y - 11} width="15" height="15" className="oca-icon" aria-hidden="true" />
                  <text x={x - 11} y={y - 9} className="oca-num small">{sq}</text>
                  {to !== null && <text x={x + 11} y={y - 9} className="oca-to">→{to}</text>}
                  <Caption x={x} y={y + 9.5} text={ocaCaption(special.kind)} />
                </>
              ) : (
                <text x={x} y={y + 0.5} className="oca-num">{sq}</text>
              )}
            </g>
          );
        })}
        {ladders.map(({ from: [ax, ay], to: [bx, by] }, i) => {
          // The ladder crosses the road between its two squares, leaving their numbers free.
          const dist = Math.hypot(bx - ax, by - ay);
          const [ux, uy] = [(bx - ax) / dist, (by - ay) / dist];
          const [x1, y1, x2, y2] = [ax + ux * 12, ay + uy * 12, bx - ux * 12, by - uy * 12];
          const len = Math.hypot(x2 - x1, y2 - y1);
          const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
          const rungs = Math.max(3, Math.round(len / 6));
          return (
            <g key={i} className="oca-ladder" transform={`translate(${x1} ${y1}) rotate(${angle})`}>
              {Array.from({ length: rungs }, (_, k) => {
                const x = ((k + 0.5) / rungs) * len;
                return <line key={k} x1={x} y1="-5" x2={x} y2="5" className="rung" />;
              })}
              <line x1="-3" y1="-5" x2={len + 3} y2="-5" />
              <line x1="-3" y1="5" x2={len + 3} y2="5" />
            </g>
          );
        })}
        <g className="oca-island">
          <title>{ocaSquareLabel(OCA_GOAL)}</title>
          <rect x={island.x} y={island.y} width={island.w} height={island.h} rx={island.r} />
          <text x={ix} y={island.y + 20} className="oca-num">{OCA_GOAL}</text>
          <Goose x={ix - 18} y={island.y + island.h * 0.3} width="36" height="36" aria-hidden="true" />
          <Herb x={ix - 26} y={island.y + island.h * 0.3 + 22} width="14" height="14" aria-hidden="true" />
          <Herb x={ix + 12} y={island.y + island.h * 0.3 + 22} width="14" height="14" aria-hidden="true" />
          <text x={ix} y={island.y + island.h * 0.3 + 50} className="oca-goal">{t`Arrivo`}</text>
        </g>
        {shown.map((sq, i) => {
          const group = groups.get(sq)!;
          const [dx, dy] = OFFSETS[Math.min(group.length, 4)][group.indexOf(i)];
          const [x, y] = ocaCenter(sq);
          return (
            <g
              key={i}
              className={`oca-pawn c${colorOf(i)} ${i === active ? 'active' : ''} ${group.length > 1 ? 'small' : ''}`}
              style={{ transform: `translate(${x + dx}px, ${y + dy + 7}px)` }}
            >
              <g className="oca-pawn-shape">
                <GoosePawn />
              </g>
              {labels?.[i] && group.length === 1 && (
                <text x="0" y="-22" className="oca-pawn-label">{labels[i]}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
