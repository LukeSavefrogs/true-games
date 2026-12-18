import { FIFTEEN_SIZE, type FifteenDir } from '@veroplay/shared';
import { useRef, type CSSProperties, type PointerEvent } from 'react';

/** Shortest drag that counts as a swipe. */
const SWIPE_PX = 18;

interface Props {
  tiles: number[];
  /** A tile tapped (or dragged towards the gap). */
  onTap?: (cell: number) => void;
  /** A swipe that didn't start on a tile it can move: the tile next to the gap moves that way. */
  onSwipe?: (dir: FifteenDir) => void;
  solved?: boolean;
  label?: string;
}

/** Is `dir` the way from `cell` towards the gap, on its row or column? */
function towardsGap(tiles: number[], cell: number, dir: FifteenDir) {
  const gap = tiles.indexOf(0);
  const [r, c] = [Math.floor(cell / FIFTEEN_SIZE), cell % FIFTEEN_SIZE];
  const [gr, gc] = [Math.floor(gap / FIFTEEN_SIZE), gap % FIFTEEN_SIZE];
  if (r === gr) return (dir === 'left' && gc < c) || (dir === 'right' && gc > c);
  if (c === gc) return (dir === 'up' && gr < r) || (dir === 'down' && gr > r);
  return false;
}

/**
 * The 4×4 wooden tray: tap a tile in the gap's row or column to slide it (with
 * the ones between), or drag it towards the gap; a swipe elsewhere moves the
 * tile next to the gap that way. Tiles are keyed by their number, so they slide.
 */
export function BoardFifteen({ tiles, onTap, onSwipe, solved, label }: Props) {
  // The start of the drag, and the tile under it; one move per touch.
  const drag = useRef<{ x: number; y: number; id: number; cell: number | null; done: boolean } | null>(null);

  function down(e: PointerEvent) {
    if (!onTap || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-cell]');
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      cell: el ? Number(el.dataset.cell) : null,
      done: false,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function move(e: PointerEvent) {
    const from = drag.current;
    if (!from || from.done || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    from.done = true;
    const dir: FifteenDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (from.cell !== null && towardsGap(tiles, from.cell, dir)) onTap?.(from.cell);
    else onSwipe?.(dir);
  }

  // Taps are handled on pointerup: a quick double tap may send a single click.
  function up(e: PointerEvent) {
    const from = drag.current;
    drag.current = null;
    if (!from || from.done || from.id !== e.pointerId || from.cell === null) return;
    onTap?.(from.cell);
  }

  return (
    <div
      className={`fifteen-tray${solved ? ' solved' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => (drag.current = null)}
      role="img"
      aria-label={label}
    >
      <div className="fifteen-grid">
        {Array.from({ length: FIFTEEN_SIZE * FIFTEEN_SIZE }, (_, i) => (
          <span key={`slot-${i}`} className="fifteen-slot" style={cellStyle(i)} />
        ))}
        {sortedTiles(tiles).map(({ value, cell }) => (
          <span
            key={value}
            className={`fifteen-tile${value === cell + 1 ? ' home' : ''}`}
            data-cell={cell}
            data-v={value}
            style={cellStyle(cell)}
          >
            <span className={`fifteen-num${value > 9 ? ' d2' : ''}`}>{value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** The tiles in the order of their numbers, so React keeps each element in place in the DOM. */
const sortedTiles = (tiles: number[]) =>
  tiles
    .map((value, cell) => ({ value, cell }))
    .filter((t) => t.value)
    .sort((a, b) => a.value - b.value);

const cellStyle = (cell: number) =>
  ({ '--r': Math.floor(cell / FIFTEEN_SIZE), '--c': cell % FIFTEEN_SIZE }) as CSSProperties;
