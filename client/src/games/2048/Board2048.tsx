import { G2048_CELLS, G2048_SIZE, type G2048Dir, type G2048Step } from '@veroplay/shared';
import { useRef, type CSSProperties, type PointerEvent } from 'react';

/** A tile drawn on the board: the same id keeps the same element, so it slides. */
export interface Tile {
  id: number;
  value: number;
  cell: number;
  /**
   * `placed` is drawn where it is, `still` slides to its cell, `new` appears,
   * `merged` pops over the two `gone` tiles that slid under it.
   */
  kind: 'placed' | 'still' | 'new' | 'merged' | 'gone';
}

let nextId = 1;

/** The tiles of a grid, drawn where they are (e.g. at the start or after an undo). */
export const tilesOf = (cells: number[]): Tile[] =>
  cells.flatMap((value, cell) => (value ? [{ id: nextId++, value, cell, kind: 'placed' as const }] : []));

/** The tiles after a move: they slide from their cells, then merge and a new one appears. */
export function tilesAfter(tiles: Tile[], step: G2048Step, cells: number[]): Tile[] {
  const at = new Map(tiles.filter((t) => t.kind !== 'gone').map((t) => [t.cell, t]));
  const out: Tile[] = [];
  for (const { from, to } of step.slides) {
    const t = at.get(from);
    if (!t) continue;
    out.push({ ...t, cell: to, kind: step.merged.includes(to) ? 'gone' : 'still' });
  }
  for (const cell of step.merged) out.push({ id: nextId++, value: cells[cell], cell, kind: 'merged' });
  if (step.spawned !== null) out.push({ id: nextId++, value: cells[step.spawned], cell: step.spawned, kind: 'new' });
  return out;
}

/** Shortest drag that counts as a swipe. */
const SWIPE_PX = 24;

interface Props {
  tiles: Tile[];
  onMove?: (dir: G2048Dir) => void;
  /** Smaller board (e.g. in the tutorial). */
  small?: boolean;
  over?: boolean;
  label?: string;
}

/** The 4×4 grid: swipe on it (or drag with the mouse) to move the tiles. */
export function Board2048({ tiles, onMove, small, over, label }: Props) {
  // One move per swipe: the start of the drag, until it moves far enough.
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);

  function down(e: PointerEvent) {
    if (!onMove || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function move(e: PointerEvent) {
    const from = drag.current;
    if (!from || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    drag.current = null;
    onMove?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  }

  return (
    <div
      className={`g2048-board${small ? ' small' : ''}${over ? ' over' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      role="img"
      aria-label={label}
    >
      <div className="g2048-grid">
        {Array.from({ length: G2048_CELLS }, (_, i) => (
          <span key={i} className="g2048-cell" style={cellStyle(i)} />
        ))}
        {tiles.map((t) => (
          <span
            key={t.id}
            className={`g2048-tile ${t.kind}`}
            data-v={Math.min(t.value, 8192)}
            style={cellStyle(t.cell)}
          >
            <span className={`g2048-num d${String(t.value).length}`}>{t.value}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const cellStyle = (cell: number) =>
  ({ '--r': Math.floor(cell / G2048_SIZE), '--c': cell % G2048_SIZE }) as CSSProperties;
