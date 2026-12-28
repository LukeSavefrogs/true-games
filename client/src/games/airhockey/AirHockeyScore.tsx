import type { AirHockeyTable as TableStyle } from '@veroplay/shared';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { LOOKS } from './look';

/*
 * The score that shows on the table at every goal, in the style of the table.
 * The number of who scored changes from the old one to the new one: the styles
 * are the final state, and the animations in airhockey.css start from the old one.
 */

interface MarkProps {
  value: number;
  /** The number before the goal, only for who scored. */
  before?: number;
  color: string;
}

interface Props {
  table: TableStyle;
  /** The seat on the near side. */
  seat: number;
  score: [number, number];
  scorer: number;
}

export function AirHockeyScore({ table, seat, score, scorer }: Props) {
  const Mark = MARKS[table];
  return (
    <div className={`ah-marks ah-marks-${table}`} aria-hidden>
      {/* Each number is in the half of its player. */}
      {[1 - seat, seat].map((i) => (
        <Mark
          key={i}
          value={score[i]}
          before={i === scorer ? score[i] - 1 : undefined}
          color={LOOKS[table].mallets[i]}
        />
      ))}
    </div>
  );
}

const MARKS: Record<TableStyle, (props: MarkProps) => ReactNode> = {
  ice: IceMark,
  neon: NeonMark,
  redblue: CardMark,
  soccer: LedMark,
  space: StarsMark,
  watercolor: PaintMark,
};

const css = (vars: Record<`--${string}`, string | number>) => vars as CSSProperties;

/** The new number, over the old one that goes away. */
function Swap({ value, before, draw }: MarkProps & { draw: (n: number) => ReactNode }) {
  return (
    <span className={before === undefined ? 'ah-mark' : 'ah-mark changed'}>
      {before !== undefined && <span className="before">{draw(before)}</span>}
      <span className="after">{draw(value)}</span>
    </span>
  );
}

function Digits({ n, size, ...props }: { n: number; size: number; className?: string; y?: number }) {
  return (
    <text x="55" y={84} textAnchor="middle" fontSize={n > 9 ? size * 0.72 : size} {...props}>
      {n}
    </text>
  );
}

/** Carved by skates. */
function IceMark(props: MarkProps) {
  const id = useId();
  return (
    <Swap
      {...props}
      draw={(n) => (
        <svg viewBox="0 0 110 100">
          <clipPath id={`${id}${n}`}>
            <Digits n={n} size={100} />
          </clipPath>
          <Digits n={n} size={100} className="edge" />
          <Digits n={n} size={100} className="ice" />
          <g clipPath={`url(#${id}${n})`}>
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                className="scratch"
                pathLength={1}
                d={`M${i * 13 - 40} 100L${i * 13 + 10 + (i % 3) * 9} 0`}
                style={css({ '--i': i })}
              />
            ))}
          </g>
        </svg>
      )}
    />
  );
}

/** A sign that flickers on. */
function NeonMark(props: MarkProps) {
  return (
    <Swap
      {...props}
      draw={(n) => (
        <svg viewBox="0 0 110 100" style={{ color: props.color }}>
          <Digits n={n} size={98} />
        </svg>
      )}
    />
  );
}

/** Cards that flip, a half at a time. */
function CardMark({ value, before, color }: MarkProps) {
  const half = (n: number, side: string) => (
    <span className={`half ${side} ${n > 9 ? 'long' : ''}`} style={{ backgroundColor: color }}>
      {n}
    </span>
  );
  return (
    <span className={before === undefined ? 'ah-mark' : 'ah-mark changed'}>
      <span className="ah-card">
        {half(value, 'top')}
        {half(value, 'bottom')}
        {before !== undefined && (
          <>
            {half(before, 'bottom old')}
            {half(before, 'top flap')}
            {half(value, 'bottom flap')}
          </>
        )}
      </span>
    </span>
  );
}

/** 5 × 7 dots for each digit, a row after the other. */
const DOTS = [
  '01110100011000110001100011000101110',
  '00100011000010000100001000010001110',
  '01110100010000100110010001000011111',
  '01110100010000100110000011000101110',
  '00010001100101010010111110001000010',
  '11111100001111000001000011000101110',
  '00110010001000011110100011000101110',
  '11111000010001000100010000100001000',
  '01110100011000101110100011000101110',
  '01110100011000101111000010001001100',
];

/** The scoreboard of a stadium: its lights change one by one. */
function LedMark({ value, before = value, color }: MarkProps) {
  const size = String(value).length;
  const lights = (n: number) =>
    [...String(n).padStart(size)].flatMap((d, i) =>
      [...(d === ' ' ? '0'.repeat(35) : DOTS[Number(d)])].map((v, j) => ({
        on: v === '1',
        x: i * 60 + (j % 5) * 10 + 5,
        y: Math.floor(j / 5) * 10 + 5,
      })),
    );
  const old = lights(before);
  const now = lights(value);
  const changes = now.flatMap((l, i) => (l.on === old[i].on ? [] : [i]));
  return (
    <svg className="ah-mark" viewBox={`0 0 ${size * 60 - 10} 70`} style={{ color }}>
      {now.map((l, i) => {
        const order = changes.indexOf(i);
        return (
          <circle
            key={i}
            cx={l.x}
            cy={l.y}
            r={4}
            className={`${l.on ? 'on' : 'off'} ${order < 0 ? '' : 'changed'}`}
            style={order < 0 ? undefined : css({ '--i': order / changes.length })}
          />
        );
      })}
    </svg>
  );
}

type Point = [number, number];
/** The strokes of each number, up to the highest target. */
const STARS: Point[][][] = [
  [
    [
      [42, 10],
      [63, 28],
      [63, 64],
      [42, 84],
      [20, 64],
      [20, 28],
      [42, 10],
    ],
  ],
  [
    [
      [24, 26],
      [42, 10],
      [42, 45],
      [42, 82],
    ],
  ],
  [
    [
      [18, 28],
      [32, 11],
      [54, 12],
      [63, 32],
      [42, 56],
      [18, 82],
      [66, 82],
    ],
  ],
  [
    [
      [20, 14],
      [60, 12],
      [38, 40],
      [62, 58],
      [46, 84],
      [18, 76],
    ],
  ],
  [
    [
      [54, 84],
      [54, 11],
      [16, 58],
      [70, 58],
    ],
  ],
  [
    [
      [62, 11],
      [27, 11],
      [22, 43],
      [52, 42],
      [64, 64],
      [46, 84],
      [18, 78],
    ],
  ],
  [
    [
      [56, 10],
      [30, 32],
      [20, 62],
      [40, 84],
      [63, 68],
      [48, 46],
      [20, 62],
    ],
  ],
  [
    [
      [18, 13],
      [65, 11],
      [46, 46],
      [34, 84],
    ],
  ],
  [
    [
      [42, 45],
      [22, 28],
      [42, 10],
      [62, 28],
      [42, 45],
      [64, 66],
      [42, 84],
      [20, 66],
      [42, 45],
    ],
  ],
  [
    [
      [62, 30],
      [42, 48],
      [21, 30],
      [42, 10],
      [62, 30],
      [58, 60],
      [40, 84],
    ],
  ],
  [
    [
      [4, 28],
      [18, 13],
      [18, 82],
    ],
    [
      [58, 12],
      [78, 30],
      [78, 64],
      [58, 82],
      [39, 64],
      [39, 30],
      [58, 12],
    ],
  ],
];

/** A constellation: the stars move and the lines join them again. */
function StarsMark({ value, before, color }: MarkProps) {
  const unique = (n: number) => [...new Map(STARS[n].flat().map((p) => [p.join(), p])).values()];
  const stars = unique(value);
  const old = before === undefined ? null : unique(before);
  const lines = (n: number, className: string) =>
    STARS[n].map((points, i) => <polyline key={i} className={className} pathLength={1} points={points.join(' ')} />);
  return (
    <svg className={old ? 'ah-mark changed' : 'ah-mark'} viewBox="0 0 84 94" style={{ color }}>
      {before !== undefined && lines(before, 'before')}
      {lines(value, 'after')}
      {stars.map(([x, y], i) => {
        const [ox, oy] = old ? old[Math.floor((i * old.length) / stars.length)] : [x, y];
        const r = i % 2 ? 6.5 : 9;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className="star" style={css({ '--x': `${ox - x}px`, '--y': `${oy - y}px`, '--i': i })}>
              <circle r={r + 3} />
              <path d={`M0 ${-r}Q0 0 ${r} 0Q0 0 0 ${r}Q0 0 ${-r} 0Q0 0 0 ${-r}Z`} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** A drop of paint that spreads, with the number on it. */
function PaintMark(props: MarkProps) {
  const id = useId();
  return (
    <Swap
      {...props}
      draw={(n) => (
        <>
          <svg className="blot" viewBox="0 0 130 112" style={{ color: props.color }}>
            <filter id={`${id}${n}`} x="-30%" y="-30%" width="160%" height="160%">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed={n * 2 + 4} />
              <feDisplacementMap in="SourceGraphic" scale="22" />
            </filter>
            <g filter={`url(#${id}${n})`}>
              <ellipse cx="65" cy="56" rx="50" ry="43" opacity="0.45" />
              <ellipse cx="60" cy="60" rx="37" ry="31" opacity="0.5" />
              <ellipse className="rim" cx="65" cy="56" rx="50" ry="43" opacity="0.8" />
            </g>
          </svg>
          <svg className="number" viewBox="0 0 110 100">
            <Digits n={n} size={78} y={77} />
          </svg>
        </>
      )}
    />
  );
}
