import { t } from '@lingui/core/macro';
import { GOOSE_GOAL, GOOSE_SQUARES, type GooseBoardId, type GooseKind, type GooseState } from '@veroplay/shared';
import { useEffect, useId, useState, type ComponentType, type SVGProps } from 'react';
import { playSound } from '../../audio';
import {
  GOOSE_BAND,
  GOOSE_CELLS,
  GOOSE_GAP,
  GOOSE_H,
  GOOSE_ISLAND,
  GOOSE_TRACK,
  GOOSE_W,
  gooseCenter,
} from './geometry';
import {
  ArrowIcon,
  BridgeIcon,
  GooseIcon,
  InnIcon,
  LaurelIcon,
  MazeIcon,
  PrisonIcon,
  SkullIcon,
  WellIcon,
} from './GooseIcons';
import { ThemedBoard } from './boards/ThemedBoard';
import { Ghost } from './boards/CastleArt';
import { LAYOUTS } from './boards/layouts';
import { gooseSquareLabel } from './names';
import { GOOSE_DICE_MS, GOOSE_JUMP_MS, GOOSE_STEP_MS } from './timing';
import './goose.css';

const ICONS: Partial<Record<GooseKind, ComponentType<SVGProps<SVGSVGElement>>>> = {
  goose: GooseIcon,
  bridge: BridgeIcon,
  forward: ArrowIcon,
  back: (props) => <ArrowIcon back {...props} />,
  maze: MazeIcon,
  skeleton: SkullIcon,
  inn: InnIcon,
  prison: PrisonIcon,
  well: WellIcon,
};

/** Short name written on a special square, as on a printed board. */
function gooseCaption(kind: GooseKind): string {
  switch (kind) {
    case 'goose':
      return t`Goose`;
    case 'bridge':
      return t`Bridge`;
    case 'forward':
      return t`Next`;
    case 'back':
      return t`Back`;
    case 'maze':
      return t`Maze`;
    case 'skeleton':
      return t`Skeleton`;
    case 'inn':
      return t`Inn`;
    case 'prison':
      return t`Prison`;
    case 'well':
      return t`Boneyard`;
    default:
      return '';
  }
}

/**
 * Plays the last move: the dice tumble, then the pawn walks square by
 * square (jumps glide). Returns where each pawn is shown meanwhile.
 */
export function useGooseAnimation(state: GooseState) {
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
    const id = setTimeout(() => setSeen({ rolls: state.rolls, step: 0 }), GOOSE_DICE_MS);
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
      seen.step === 0 ? 0 : jump ? GOOSE_JUMP_MS : GOOSE_STEP_MS,
    );
    return () => clearTimeout(id);
  }, [walking, seen, path, state.last]);

  const shown = state.pos.map((p, i) => {
    const last = state.last;
    if (!last || !(rolling || walking)) return p;
    // The pawns moved by someone else's move wait for theirs to arrive.
    if (i !== last.player) return last.before?.[i] ?? p;
    return rolling || seen.step === 0 ? last.from : path[seen.step - 1];
  });
  // The ghost moves at the end of the round, after the pawn.
  const [ghost, setGhost] = useState(state.ghost);
  const settled = !rolling && !walking && !fresh;
  useEffect(() => {
    if (settled) setGhost(state.ghost);
  }, [settled, state.ghost]);
  return { rolling, walking, shown, ghost };
}

/** A small paper ribbon with the name of a special square. */
function Caption({ x, y, text }: { x: number; y: number; text: string }) {
  const w = text.length * 3 + 4;
  return (
    <g className="goose-caption">
      <rect x={x - w / 2} y={y - 3.4} width={w} height="6.8" rx="1.5" />
      <text x={x} y={y + 0.3}>
        {text}
      </text>
    </g>
  );
}

/** Pawns on the same square sit side by side. */
const OFFSETS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-5, 0],
    [5, 0],
  ],
  3: [
    [-6, -2],
    [6, -2],
    [0, 4],
  ],
  4: [
    [-6, -3],
    [6, -3],
    [-6, 4],
    [6, 4],
  ],
};

/** A goose-shaped pawn, standing on (0, 0). */
function GoosePawn() {
  return (
    <>
      <ellipse cx="0" cy="0" rx="7.5" ry="2.4" className="goose-pawn-base" />
      <path d="M-8.5,-6.5 L-12,-9.5 L-7,-8.6 Z" className="goose-pawn-body" />
      <path d="M1.5,-7 C1,-11 1.6,-14.5 3.8,-16.5" className="goose-pawn-neck" />
      <ellipse cx="-1.5" cy="-5.3" rx="7.8" ry="4.6" className="goose-pawn-body" />
      <circle cx="4.4" cy="-17" r="2.9" className="goose-pawn-body" />
      <path d="M6.8,-18 L10.6,-16.7 L6.8,-15.4 Z" className="goose-pawn-beak" />
      <circle cx="5" cy="-17.6" r="0.75" className="goose-pawn-eye" />
    </>
  );
}

/** Soft watercolor patches on the paper: [cx, cy, rx, ry]. */
const WASHES: [number, number, number, number][] = [
  [40, 40, 60, 50],
  [GOOSE_W - 30, GOOSE_H - 50, 66, 56],
  [GOOSE_W - 36, 50, 56, 44],
  [36, GOOSE_H - 60, 50, 44],
];

/** The classic board, without its pawns. */
function ClassicBoard() {
  const id = useId();
  const ladders = Object.entries(GOOSE_SQUARES).flatMap(([from, sq]) =>
    sq.kind === 'ladder' && sq.to > Number(from) ? [{ from: gooseCenter(Number(from)), to: gooseCenter(sq.to) }] : [],
  );
  const island = GOOSE_ISLAND;
  const ix = island.x + island.w / 2;

  return (
    <>
      {/* Soft watercolor patches in the corners. */}
      <defs>
        {[1, 2, 3].map((w) => (
          <radialGradient key={w} id={`${id}-w${w}`} className={`goose-wash w${w}`}>
            <stop offset="0" stopOpacity="1" />
            <stop offset="1" stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      {WASHES.map(([cx, cy, rx, ry], i) => (
        <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id}-w${(i % 3) + 1})`} className="goose-wash" />
      ))}
      {/* The light road between the turns, then the border of the track. */}
      <path d={GOOSE_TRACK} className="goose-road" style={{ strokeWidth: GOOSE_BAND + GOOSE_GAP + 1 }} />
      <path d={GOOSE_TRACK} className="goose-track" style={{ strokeWidth: GOOSE_BAND + 3 }} />
      {GOOSE_CELLS.map(({ d, c: [x, y] }, sq) => {
        const special = GOOSE_SQUARES[sq];
        const kind = sq === 0 ? 'start' : (special?.kind ?? 'plain');
        const Icon = special ? ICONS[special.kind] : undefined;
        const to = special && 'to' in special && special.kind !== 'ladder' ? special.to : null;
        return (
          <g key={sq} className={`goose-cell k-${kind}`}>
            <title>{gooseSquareLabel(sq)}</title>
            <path d={d} />
            {sq === 0 ? (
              <text x={x} y={y + 0.5} className="goose-start">{t`Go`}</text>
            ) : Icon && special && special.kind !== 'ladder' ? (
              <>
                <Icon x={x - 8.5} y={y - 12.5} width="17" height="17" aria-hidden="true" />
                <text x={x - 11} y={y - 9} className="goose-num small">
                  {sq}
                </text>
                {to !== null && (
                  <text x={x + 11} y={y - 9} className="goose-to">
                    →{to}
                  </text>
                )}
                <Caption x={x} y={y + 9.5} text={gooseCaption(special.kind)} />
              </>
            ) : (
              <text x={x} y={y + 0.5} className="goose-num">
                {sq}
              </text>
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
          <g key={i} className="goose-ladder" transform={`translate(${x1} ${y1}) rotate(${angle})`}>
            {Array.from({ length: rungs }, (_, k) => {
              const x = ((k + 0.5) / rungs) * len;
              return <line key={k} x1={x} y1="-5" x2={x} y2="5" className="rung" />;
            })}
            <line x1="-3" y1="-5" x2={len + 3} y2="-5" />
            <line x1="-3" y1="5" x2={len + 3} y2="5" />
          </g>
        );
      })}
      <g className="goose-island">
        <title>{gooseSquareLabel(GOOSE_GOAL)}</title>
        <rect x={island.x} y={island.y} width={island.w} height={island.h} rx={island.r} />
        <text x={ix} y={island.y + 20} className="goose-num">
          {GOOSE_GOAL}
        </text>
        <LaurelIcon x={ix - 29} y={island.y + island.h * 0.3 + 4} width="24" height="30" aria-hidden="true" />
        <LaurelIcon flip x={ix + 5} y={island.y + island.h * 0.3 + 4} width="24" height="30" aria-hidden="true" />
        <GooseIcon x={ix - 17} y={island.y + island.h * 0.3} width="34" height="34" aria-hidden="true" />
        <text x={ix} y={island.y + island.h * 0.3 + 50} className="goose-goal">
          {t({ message: 'Finish', context: 'square' })}
        </text>
      </g>
    </>
  );
}

/** Where a pawn on `square` stands. */
function centerOf(board: GooseBoardId, square: number): [number, number] {
  if (board === 'classic') return gooseCenter(square);
  const { cells, goal } = LAYOUTS[board];
  return square >= GOOSE_GOAL ? goal : cells[square].c;
}

interface Props {
  state: GooseState;
  /** Square shown for each pawn (during the animation). */
  shown: number[];
  /** Square of the ghost, on the board that has it. */
  ghost?: number;
  /** Pawn to highlight (whose turn it is), null for none. */
  active: number | null;
  colorOf: (player: number) => number;
  /** Short name over each pawn ("Tu", "CPU"…). */
  labels?: string[];
}

export function GooseBoard({ state, shown, ghost, active, colorOf, labels }: Props) {
  const board = state.board ?? 'classic';
  const groups = new Map<number, number[]>();
  shown.forEach((sq, i) => groups.set(sq, [...(groups.get(sq) ?? []), i]));
  const haunted = ghost === undefined ? null : centerOf(board, ghost);

  return (
    <div className={`goose-board ${board === 'classic' ? '' : `goose-themed b-${board}`}`}>
      <svg viewBox={`0 0 ${GOOSE_W} ${GOOSE_H}`} role="img" aria-label={t`Game of the Goose board`}>
        {board === 'classic' ? <ClassicBoard /> : <ThemedBoard board={board} />}
        {haunted && (
          <g className="goose-ghost" style={{ transform: `translate(${haunted[0] + 1}px, ${haunted[1] - 6}px)` }}>
            <Ghost width="15" height="15" />
          </g>
        )}
        {shown.map((sq, i) => {
          const group = groups.get(sq)!;
          const [dx, dy] = OFFSETS[Math.min(group.length, 4)][group.indexOf(i)];
          const [x, y] = centerOf(board, sq);
          return (
            <g
              key={i}
              className={`goose-pawn c${colorOf(i)} ${i === active ? 'active' : ''} ${group.length > 1 ? 'small' : ''}`}
              style={{ transform: `translate(${x + dx}px, ${y + dy + 7}px)` }}
            >
              <g className="goose-pawn-shape">
                <GoosePawn />
              </g>
              {labels?.[i] && group.length === 1 && (
                <text x="0" y="-22" className="goose-pawn-label">
                  {labels[i]}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
