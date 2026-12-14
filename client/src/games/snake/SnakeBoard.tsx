import type { SnakeDir, SnakeFruitKind, SnakeState } from '@veroplay/shared';
import { useState, type ComponentType, type SVGProps } from 'react';
// Noto Emoji by Google, Apache License 2.0: https://github.com/googlefonts/noto-emoji
import Banana from '~icons/noto/banana';
import Cherries from '~icons/noto/cherries';
import GreenApple from '~icons/noto/green-apple';
import RedApple from '~icons/noto/red-apple';
import Strawberry from '~icons/noto/strawberry';

export const FRUIT_ICONS: Record<SnakeFruitKind, ComponentType<SVGProps<SVGSVGElement>>> = {
  cherry: Cherries,
  redApple: RedApple,
  greenApple: GreenApple,
  strawberry: Strawberry,
  banana: Banana,
};

const ANGLE: Record<SnakeDir, number> = { right: 0, down: 90, left: 180, up: 270 };

interface Props {
  state: SnakeState;
  /** Glide time of a step (0: jump, e.g. before the start). */
  glideMs: number;
}

/**
 * The arena, drawn in SVG with one unit per cell: a soft checkered grid,
 * the fruits and the snake, whose segments glide from cell to cell.
 */
export function SnakeBoard({ state, glideMs }: Props) {
  const { cols, rows, body, fruits } = state;
  const glide = { transition: glideMs ? `transform ${glideMs}ms linear` : 'none' };
  // A segment that went through a wall jumps to the other side instead of
  // gliding back across the whole arena.
  // The previous body is kept in state (updated during render, as React
  // suggests for values from the previous render), not read from a ref.
  const [seen, setSeen] = useState({ body, before: body });
  if (seen.body !== body) setSeen({ body, before: seen.body });
  const before = seen.body === body ? seen.before : seen.body;
  const jumped = (i: number) => {
    const from = before[i];
    return !!from && Math.abs(from.x - body[i].x) + Math.abs(from.y - body[i].y) > 1;
  };
  return (
    <svg className={state.over ? 'snake-board over' : 'snake-board'} viewBox={`0 0 ${cols} ${rows}`} role="img" aria-hidden>
      <defs>
        <pattern id="snake-check" width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="1" height="1" className="snake-cell-a" />
          <rect x="1" y="1" width="1" height="1" className="snake-cell-a" />
        </pattern>
        <radialGradient id="snake-skin" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#c8efb4" />
          <stop offset="0.55" stopColor="#82cf8f" />
          <stop offset="1" stopColor="#4fa592" />
        </radialGradient>
        <radialGradient id="snake-glow">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={cols} height={rows} className="snake-cell-b" />
      <rect width={cols} height={rows} fill="url(#snake-check)" />

      {fruits.map((f) => {
        const Icon = FRUIT_ICONS[f.kind];
        return (
          <g key={`${f.x}-${f.y}`} className="snake-fruit">
            <circle cx={f.x + 0.5} cy={f.y + 0.5} r={0.6} fill="url(#snake-glow)" />
            <Icon x={f.x + 0.1} y={f.y + 0.1} width={0.8} height={0.8} />
          </g>
        );
      })}

      {/* Drawn tail first, so the head stays on top. */}
      {body
        .map((c, i) => ({ c, i }))
        .reverse()
        .map(({ c, i }) => (
          <g key={i} style={{ ...(jumped(i) ? { transition: 'none' } : glide), transform: `translate(${c.x}px, ${c.y}px)` }}>
            {i === 0 ? (
              <g transform={`rotate(${ANGLE[state.dir]} 0.5 0.5)`} className="snake-head">
                <path d="M0.75 0.5 l0.22 -0.05 M0.75 0.5 l0.22 0.05" className="snake-tongue" />
                <rect x={0.04} y={0.06} width={0.84} height={0.88} rx={0.38} fill="url(#snake-skin)" className="snake-seg" />
                <circle cx={0.6} cy={0.3} r={0.11} className="snake-eye" />
                <circle cx={0.6} cy={0.7} r={0.11} className="snake-eye" />
                <circle cx={0.64} cy={0.3} r={0.05} className="snake-pupil" />
                <circle cx={0.64} cy={0.7} r={0.05} className="snake-pupil" />
                <circle cx={0.36} cy={0.22} r={0.07} className="snake-blush" />
                <circle cx={0.36} cy={0.78} r={0.07} className="snake-blush" />
              </g>
            ) : (
              <Segment scale={1 - Math.min(i / body.length, 1) * 0.18} />
            )}
          </g>
        ))}
    </svg>
  );
}

/** A body segment, a touch smaller towards the tail (`scale`). */
function Segment({ scale }: { scale: number }) {
  const size = 0.8 * scale;
  const at = (1 - size) / 2;
  return <rect x={at} y={at} width={size} height={size} rx={size / 3} fill="url(#snake-skin)" className="snake-seg" />;
}
