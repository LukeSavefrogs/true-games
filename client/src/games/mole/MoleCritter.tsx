import type { MoleKind } from '@veroplay/shared';

/*
 * The creatures, drawn in a 100 × 100 box with the hole's rim at y = 80:
 * only what is above the rim shows. Flat pastel shapes with a thin ink
 * outline, like the rest of the site.
 */

const FUR: Record<MoleKind, { fur: string; belly: string; line: string }> = {
  mole: { fur: '#9a7b68', belly: '#c9ad98', line: 'rgb(60 40 30 / 0.35)' },
  helmet: { fur: '#9a7b68', belly: '#c9ad98', line: 'rgb(60 40 30 / 0.35)' },
  gold: { fur: '#e0b23c', belly: '#f7df8f', line: 'rgb(120 80 10 / 0.4)' },
  bunny: { fur: '#f3eee8', belly: '#ffffff', line: '#c9bdb2' },
};

/** A small four-pointed sparkle centered on (x, y). */
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3}Z`;

export function Critter({ kind, dizzy, helmet }: { kind: MoleKind; dizzy: boolean; helmet: boolean }) {
  const { fur, belly, line } = FUR[kind];
  const bunny = kind === 'bunny';
  return (
    <>
      {bunny && (
        <g stroke={line} strokeWidth="1.5">
          <ellipse cx="38" cy="16" rx="7" ry="20" fill={fur} transform="rotate(-10 38 30)" />
          <ellipse cx="38" cy="18" rx="3.5" ry="14" fill="#f6c3d3" stroke="none" transform="rotate(-10 38 30)" />
          <ellipse cx="62" cy="16" rx="7" ry="20" fill={fur} transform="rotate(10 62 30)" />
          <ellipse cx="62" cy="18" rx="3.5" ry="14" fill="#f6c3d3" stroke="none" transform="rotate(10 62 30)" />
        </g>
      )}
      <path d="M22 96 V58 a28 28 0 0 1 56 0 V96Z" fill={fur} stroke={line} strokeWidth="1.5" />
      <ellipse cx="50" cy="78" rx="17" ry="16" fill={belly} opacity="0.8" />
      {kind === 'gold' && (
        <g fill="#fff" opacity="0.9">
          <path d={sparkle(32, 44, 7)} />
          <path d={sparkle(72, 62, 5)} />
        </g>
      )}
      {dizzy ? (
        <path
          d="M35 50 l8 8 M43 50 l-8 8 M57 50 l8 8 M65 50 l-8 8"
          stroke="#3a2a22"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      ) : (
        <g>
          <circle cx="39" cy="54" r="4" fill="#2d2420" />
          <circle cx="61" cy="54" r="4" fill="#2d2420" />
          <circle cx="40.3" cy="52.6" r="1.3" fill="#fff" />
          <circle cx="62.3" cy="52.6" r="1.3" fill="#fff" />
        </g>
      )}
      <ellipse cx="33" cy="63" rx="5" ry="3" fill="#f29bb8" opacity="0.55" />
      <ellipse cx="67" cy="63" rx="5" ry="3" fill="#f29bb8" opacity="0.55" />
      {bunny ? (
        <>
          <ellipse cx="50" cy="63" rx="4" ry="3" fill="#ef8fb0" />
          <path d="M46 69 q4 4 8 0" stroke="#8a6f66" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="50" cy="63" rx="7" ry="5" fill="#ef8fb0" stroke="rgb(120 40 60 / 0.4)" strokeWidth="1" />
          <path
            d="M36 66 h-12 M36 69 l-11 3 M64 66 h12 M64 69 l11 3"
            stroke="rgb(60 40 30 / 0.45)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </>
      )}
      {kind === 'helmet' && helmet && (
        <g stroke="#b8862a">
          <path d="M24 46 a26 22 0 0 1 52 0 Z" fill="#f2c14e" strokeWidth="1.5" />
          <rect x="20" y="43" width="60" height="6" rx="3" fill="#e3a93a" strokeWidth="1.2" />
          <circle cx="50" cy="33" r="5.5" fill="#fff6d6" strokeWidth="1.2" />
        </g>
      )}
      {dizzy && (
        <g fill="#f2c14e" stroke="#b8862a" strokeWidth="0.8" className="mole-stars">
          <path d={sparkle(31, 28, 6)} />
          <path d={sparkle(70, 25, 5)} />
        </g>
      )}
    </>
  );
}

/** The paws resting on the rim, drawn over its front lip. */
export function Paws({ kind }: { kind: MoleKind }) {
  if (kind === 'bunny') return null;
  const { belly, line } = FUR[kind];
  return (
    <g fill={belly} stroke={line} strokeWidth="1">
      <ellipse cx="34" cy="80" rx="6" ry="4" />
      <ellipse cx="66" cy="80" rx="6" ry="4" />
    </g>
  );
}
