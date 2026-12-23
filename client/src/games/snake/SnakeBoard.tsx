import type { SnakeDir, SnakeFruitKind, SnakeState } from '@veroplay/shared';
import { useId, useState, type ComponentType, type SVGProps } from 'react';
// Noto Emoji by Google, Apache License 2.0: https://github.com/googlefonts/noto-emoji
import Banana from '~icons/noto/banana';
import Cherries from '~icons/noto/cherries';
import GreenApple from '~icons/noto/green-apple';
import RedApple from '~icons/noto/red-apple';
import Strawberry from '~icons/noto/strawberry';
import { Potion, ShieldBadge, ShieldHalo } from './SnakeShield';
import { findSnakeSkin, type SnakeSkin, type SnakeSkinId } from './skins';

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
  skin?: SnakeSkinId;
}

/**
 * The arena, drawn in SVG with one unit per cell: a soft checkered grid,
 * the fruits and the snake, whose segments glide from cell to cell.
 */
export function SnakeBoard({ state, glideMs, skin: skinId = 'mint' }: Props) {
  const { cols, rows, body, fruits } = state;
  const skin = findSnakeSkin(skinId);
  // Ids unique to this board: a page can show several (e.g. the skin previews).
  const uid = useId();
  const glide = { transition: glideMs ? `transform ${glideMs}ms linear` : 'none' };
  // A segment that went through a wall jumps to the other side instead of
  // gliding back across the whole arena. (A head whose step was taken again
  // towards a turn moves one cell diagonally: it still glides.)
  // The previous body is kept in state (updated during render, as React
  // suggests for values from the previous render), not read from a ref.
  const [seen, setSeen] = useState({ body, before: body });
  if (seen.body !== body) setSeen({ body, before: seen.body });
  const before = seen.body === body ? seen.before : seen.body;
  const jumped = (i: number) => {
    const from = before[i];
    return !!from && Math.max(Math.abs(from.x - body[i].x), Math.abs(from.y - body[i].y)) > 1;
  };
  const place = (i: number) => ({
    ...(jumped(i) ? { transition: 'none' } : glide),
    transform: `translate(${body[i].x}px, ${body[i].y}px)`,
  });
  return (
    <svg
      className={state.over ? 'snake-board over' : 'snake-board'}
      viewBox={`0 0 ${cols} ${rows}`}
      role="img"
      aria-hidden
    >
      <defs>
        <pattern id={`${uid}check`} width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="1" height="1" className="snake-cell-a" />
          <rect x="1" y="1" width="1" height="1" className="snake-cell-a" />
        </pattern>
        <SkinGradients skin={skin} uid={uid} />
        <radialGradient id={`${uid}glow`}>
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${uid}potion`}>
          <stop offset="0" stopColor="#5fe3dc" stopOpacity="0.9" />
          <stop offset="1" stopColor="#5fe3dc" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={cols} height={rows} className="snake-cell-b" />
      <rect width={cols} height={rows} fill={`url(#${uid}check)`} />

      {state.shieldMs > 0 && <ShieldHalo length={body.length} place={place} ms={state.shieldMs} />}

      {fruits.map((f) => {
        const Icon = FRUIT_ICONS[f.kind];
        return (
          <g key={`${f.x}-${f.y}`} className="snake-fruit">
            <circle cx={f.x + 0.5} cy={f.y + 0.5} r={0.6} fill={`url(#${uid}glow)`} />
            <Icon x={f.x + 0.1} y={f.y + 0.1} width={0.8} height={0.8} />
          </g>
        );
      })}

      {state.potion && (
        <g key={`potion-${state.potion.x}-${state.potion.y}`} className="snake-fruit">
          <circle cx={state.potion.x + 0.5} cy={state.potion.y + 0.5} r={0.7} fill={`url(#${uid}potion)`} />
          <Potion x={state.potion.x + 0.05} y={state.potion.y + 0.05} width={0.9} height={0.9} />
        </g>
      )}

      {/* Drawn tail first, so the head stays on top. */}
      {body
        .map((_, i) => i)
        .reverse()
        .map((i) => (
          <g key={i} style={place(i)}>
            {i === 0 ? (
              <Head skin={skin} uid={uid} angle={ANGLE[state.dir]} />
            ) : (
              <Segment skin={skin} uid={uid} i={i} length={body.length} />
            )}
          </g>
        ))}

      {state.shieldMs > 0 && <ShieldBadge state={state} transition={place(0).transition} />}
    </svg>
  );
}

const fillOf = (skin: SnakeSkin, uid: string, i: number) => `url(#${uid}skin${i % skin.bands.length})`;

/** A colour of the skin, swapped in the dark theme when the skin has one for it. */
const themed = (color: string, dark?: string) => (dark && dark !== color ? `light-dark(${color}, ${dark})` : color);

const strokeOf = (skin: SnakeSkin) => ({ stroke: themed(skin.stroke, skin.dark?.stroke) });

/** One shading gradient per colour band of the skin. */
function SkinGradients({ skin, uid }: { skin: SnakeSkin; uid: string }) {
  return skin.bands.map((shade, b) => (
    <radialGradient key={b} id={`${uid}skin${b}`} cx="0.35" cy="0.3" r="0.8">
      {shade.map((color, k) => (
        <stop key={k} offset={[0, 0.55, 1][k]} style={{ stopColor: themed(color, skin.dark?.bands[b][k]) }} />
      ))}
    </radialGradient>
  ));
}

/** The head, pointing right before the rotation by `angle`. */
function Head({ skin, uid, angle }: { skin: SnakeSkin; uid: string; angle: number }) {
  return (
    <g transform={`rotate(${angle} 0.5 0.5)`} className="snake-head">
      <path d="M0.75 0.5 l0.22 -0.05 M0.75 0.5 l0.22 0.05" className="snake-tongue" />
      {skin.wear === 'horns' && (
        <g className="snake-horns">
          <path d="M0.3 0.16 Q0.18 0.02 0.04 0.02 Q0.14 0.12 0.18 0.24 Z" />
          <path d="M0.3 0.84 Q0.18 0.98 0.04 0.98 Q0.14 0.88 0.18 0.76 Z" />
        </g>
      )}
      <rect
        x={0.04}
        y={0.06}
        width={0.84}
        height={0.88}
        rx={0.38}
        fill={fillOf(skin, uid, 0)}
        style={strokeOf(skin)}
        className="snake-seg"
      />
      <circle cx={0.6} cy={0.3} r={0.11} className="snake-eye" />
      <circle cx={0.6} cy={0.7} r={0.11} className="snake-eye" />
      <circle cx={0.64} cy={0.3} r={0.05} className="snake-pupil" />
      <circle cx={0.64} cy={0.7} r={0.05} className="snake-pupil" />
      <circle cx={0.36} cy={0.22} r={0.07} fill={skin.blush ?? '#f5a3b8'} className="snake-blush" />
      <circle cx={0.36} cy={0.78} r={0.07} fill={skin.blush ?? '#f5a3b8'} className="snake-blush" />
      {skin.wear && skin.wear !== 'horns' && <Wear kind={skin.wear} />}
    </g>
  );
}

/** Small things worn on top of the head, seen from above. */
function Wear({ kind }: { kind: 'bow' | 'crown' | 'flower' }) {
  if (kind === 'bow') {
    return (
      <g className="snake-bow">
        <path d="M0.24 0.5 L0.08 0.36 Q0.04 0.5 0.08 0.64 Z" />
        <path d="M0.24 0.5 L0.4 0.36 Q0.44 0.5 0.4 0.64 Z" />
        <circle cx={0.24} cy={0.5} r={0.055} />
      </g>
    );
  }
  if (kind === 'flower') {
    return (
      <g className="snake-flower">
        {[0, 72, 144, 216, 288].map((a) => (
          <circle key={a} cx={0.26} cy={0.4} r={0.065} transform={`rotate(${a} 0.26 0.5)`} />
        ))}
        <circle cx={0.26} cy={0.5} r={0.055} className="snake-flower-heart" />
      </g>
    );
  }
  // A crown seen from above: five points around a jewel.
  return (
    <g className="snake-crown">
      <path d="M0.270 0.300 L0.341 0.403 L0.460 0.438 L0.384 0.537 L0.388 0.662 L0.270 0.620 L0.152 0.662 L0.156 0.537 L0.080 0.438 L0.199 0.403 Z" />
      <circle cx={0.27} cy={0.5} r={0.055} className="snake-jewel" />
    </g>
  );
}

/** A body segment, a touch smaller towards the tail. */
function Segment({ skin, uid, i, length }: { skin: SnakeSkin; uid: string; i: number; length: number }) {
  const towards = Math.min(i / length, 1);
  const size = 0.8 * (1 - towards * 0.18);
  const at = (1 - size) / 2;
  return (
    <g opacity={skin.fade ? 0.95 - towards * 0.55 : undefined}>
      <rect
        x={at}
        y={at}
        width={size}
        height={size}
        rx={size / 3}
        fill={fillOf(skin, uid, i)}
        style={strokeOf(skin)}
        className="snake-seg"
      />
      {skin.marks && <Marks kind={skin.marks} i={i} />}
    </g>
  );
}

/** A star (night), a scale (dragon) or a sparkle (gold) on some segments. */
function Marks({ kind, i }: { kind: 'stars' | 'scales' | 'sparkles'; i: number }) {
  if (kind === 'scales') {
    return <path className="snake-scale" d="M0.32 0.42 Q0.5 0.6 0.68 0.42 M0.36 0.58 Q0.5 0.72 0.64 0.58" />;
  }
  if (kind === 'sparkles') {
    if (i % 3 !== 1) return null;
    return (
      <path
        className="snake-sparkle"
        d="M0.5 0.3 Q0.53 0.47 0.7 0.5 Q0.53 0.53 0.5 0.7 Q0.47 0.53 0.3 0.5 Q0.47 0.47 0.5 0.3 Z"
      />
    );
  }
  // Stars: one or two dots, in a spot that changes along the body.
  const spots = [
    [0.38, 0.4, 0.06],
    [0.6, 0.58, 0.045],
    [0.62, 0.36, 0.05],
    [0.4, 0.62, 0.055],
  ];
  const [x, y, r] = spots[i % spots.length];
  const [x2, y2, r2] = spots[(i + 2) % spots.length];
  return (
    <g className="snake-star">
      <circle cx={x} cy={y} r={r} />
      {i % 2 === 0 && <circle cx={x2} cy={y2} r={r2 * 0.7} />}
    </g>
  );
}
