import {
  BLOCKS_COLS,
  BLOCKS_HIDDEN,
  BLOCKS_KINDS,
  BLOCKS_ROWS,
  blocksLanding,
  blocksPieceCells,
  blocksShape,
  type BlocksKind,
  type BlocksState,
} from '@veroplay/shared';

/** CSS class of a cell's color: 0 empty, else 1 + the index of the piece's kind. */
const cellClass = (color: number) => (color ? `blk blk-${BLOCKS_KINDS[color - 1]}` : 'blk-empty');

/**
 * The well: the rows on screen with the blocks laid, the falling piece and,
 * under it, a faint outline of where it would land. Rows in `clearing`
 * (indexes counting the hidden ones) flash before they go.
 */
export function BlocksBoard({
  state,
  clearing,
  ghost = true,
}: {
  state: BlocksState;
  clearing?: readonly number[];
  ghost?: boolean;
}) {
  const cells: string[] = [];
  for (let y = BLOCKS_HIDDEN; y < BLOCKS_ROWS + BLOCKS_HIDDEN; y++) {
    for (let x = 0; x < BLOCKS_COLS; x++) cells.push(cellClass(state.board[y][x]));
  }
  const color = BLOCKS_KINDS.indexOf(state.piece.kind) + 1;
  const at = (x: number, y: number) => y * BLOCKS_COLS + x;
  if (!state.over && !clearing?.length) {
    if (ghost) {
      const landing = blocksPieceCells({ ...state.piece, y: blocksLanding(state) });
      for (const [x, y] of landing) if (y >= 0) cells[at(x, y)] = `blk-ghost blk-${state.piece.kind}`;
    }
    for (const [x, y] of blocksPieceCells(state.piece)) if (y >= 0) cells[at(x, y)] = `${cellClass(color)} live`;
  }
  const gone = new Set(clearing?.map((y) => y - BLOCKS_HIDDEN));
  return (
    <div className="blocks-well" aria-hidden>
      {cells.map((c, i) => (
        <span key={i} className={gone.has(Math.floor(i / BLOCKS_COLS)) ? `${c} clearing` : c} />
      ))}
    </div>
  );
}

/** A piece alone, centered in a small box (the next one, and the rules). */
export function BlocksPieceView({ kind, rot = 0 }: { kind: BlocksKind; rot?: number }) {
  const shape = blocksShape(kind, rot);
  const xs = shape.map(([x]) => x);
  const ys = shape.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const w = Math.max(...xs) - minX + 1;
  const h = Math.max(...ys) - minY + 1;
  return (
    <span className="blocks-piece" style={{ ['--w' as string]: w, ['--h' as string]: h }} aria-hidden>
      {shape.map(([x, y]) => (
        <span
          key={`${x},${y}`}
          className={`blk blk-${kind}`}
          style={{ gridColumn: x - minX + 1, gridRow: y - minY + 1 }}
        />
      ))}
    </span>
  );
}
