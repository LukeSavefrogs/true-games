import { BLOCK_PUZZLE_BOX, BLOCK_PUZZLE_PIECES, blockPuzzleHasBoxes, type BlockPuzzleState } from '@veroplay/shared';
import { useMemo, type CSSProperties, type Ref } from 'react';

/** A wooden block: the grain is shifted by its place, so no two blocks look the same. */
export function Block({ seed, className = '', style }: { seed: number; className?: string; style?: CSSProperties }) {
  const grain = { '--bp-gx': `${(seed * 37) % 100}%`, '--bp-gy': `${(seed * 61) % 100}%` } as CSSProperties;
  return <span className={`bp-block ${className}`} style={{ ...grain, ...style }} />;
}

/** A piece drawn on its own (in the tray, while dragged, in the rules). */
export function PieceView({
  piece,
  className = '',
  style,
}: {
  piece: number;
  className?: string;
  style?: CSSProperties;
}) {
  const p = BLOCK_PUZZLE_PIECES[piece];
  return (
    <span
      className={`bp-piece ${className}`}
      style={{ ...style, '--bp-w': p.w, '--bp-h': p.h } as CSSProperties}
      aria-hidden
    >
      {p.cells.map(([x, y]) => (
        <Block key={`${x}-${y}`} seed={piece * 7 + x * 3 + y} style={{ gridColumn: x + 1, gridRow: y + 1 }} />
      ))}
    </span>
  );
}

interface BoardProps {
  state: BlockPuzzleState;
  /** Cells the piece would take where it is aimed, and whether it fits there. */
  ghost?: { cells: number[]; fits: boolean } | null;
  /** Cells that the aimed piece would clear. */
  willClear?: number[];
  /** Cells just cleared, fading away (with `key` to restart the effect). */
  clearing?: { cells: number[]; key: number } | null;
  /** Cells just filled. */
  placed?: { cells: number[]; key: number } | null;
  /** Hovering a cell, or leaving the board (null). */
  onHover?: (cell: number | null) => void;
  onCell?: (cell: number) => void;
  boardRef?: Ref<HTMLDivElement>;
  label?: string;
}

/** The wooden board: a square of cells, with the 3×3 boxes shaded on the 9×9 one. */
export function BlockPuzzleBoard({
  state,
  ghost,
  willClear,
  clearing,
  placed,
  onHover,
  onCell,
  boardRef,
  label,
}: BoardProps) {
  const { size, cells } = state;
  const ghostSet = useMemo(() => new Set(ghost?.cells ?? []), [ghost]);
  const clearSet = useMemo(() => new Set(willClear ?? []), [willClear]);
  const placedSet = useMemo(() => new Set(placed?.cells ?? []), [placed]);
  const boxes = blockPuzzleHasBoxes(size);
  const sparkles = useMemo(() => sparkleSpots(clearing?.cells ?? [], clearing?.key ?? 0), [clearing]);
  return (
    <div className={`bp-frame${boxes ? ' bp-boxes' : ''}`}>
      <div
        ref={boardRef}
        className="bp-board"
        style={{ '--bp-size': size } as CSSProperties}
        role="img"
        aria-label={label}
        onPointerLeave={() => onHover?.(null)}
      >
        {cells.map((v, i) => {
          const x = i % size;
          const y = Math.floor(i / size);
          // Alternate boxes (or, without boxes, alternate cells) are a shade darker.
          const shade = boxes
            ? (Math.floor(x / BLOCK_PUZZLE_BOX) + Math.floor(y / BLOCK_PUZZLE_BOX)) % 2 === 1
            : (x + y) % 2 === 1;
          const cls = [
            'bp-cell',
            shade ? 'bp-shade' : '',
            boxes && x % BLOCK_PUZZLE_BOX === 0 && x ? 'bp-box-left' : '',
            boxes && y % BLOCK_PUZZLE_BOX === 0 && y ? 'bp-box-top' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div
              key={i}
              className={cls}
              onPointerEnter={() => onHover?.(i)}
              onPointerMove={() => onHover?.(i)}
              onClick={() => onCell?.(i)}
            >
              {v ? (
                <Block
                  key={placedSet.has(i) ? `p${placed?.key}` : 'b'}
                  seed={i}
                  className={`${clearSet.has(i) ? 'bp-will-clear' : ''} ${placedSet.has(i) ? 'bp-dropped' : ''}`}
                />
              ) : ghostSet.has(i) ? (
                <Block
                  seed={i}
                  className={`bp-ghost${ghost?.fits ? '' : ' bp-ghost-bad'}${clearSet.has(i) ? ' bp-will-clear' : ''}`}
                />
              ) : null}
              {clearing?.cells.includes(i) && <Block key={`c${clearing.key}`} seed={i} className="bp-burst" />}
            </div>
          );
        })}
        {sparkles.map((s) => (
          <span
            key={s.id}
            className="bp-sparkle"
            style={
              {
                left: `${((s.cell % size) + 0.5) * (100 / size)}%`,
                top: `${(Math.floor(s.cell / size) + 0.5) * (100 / size)}%`,
                '--bp-dx': `${s.dx}px`,
                '--bp-dy': `${s.dy}px`,
                animationDelay: `${s.delay}ms`,
              } as CSSProperties
            }
            aria-hidden
          >
            ✦
          </span>
        ))}
      </div>
    </div>
  );
}

/** A few sparkles over the cleared cells, spread out, the same for the same clear. */
function sparkleSpots(cells: number[], key: number) {
  if (!cells.length) return [];
  const count = Math.min(14, Math.max(4, Math.round(cells.length / 2)));
  let n = key % 9973;
  const next = () => {
    n = (n * 16807 + 11) % 2147483647;
    return n / 2147483647;
  };
  return Array.from({ length: count }, (_, i) => ({
    id: `${key}-${i}`,
    cell: cells[Math.floor((i / count) * cells.length)],
    dx: Math.round((next() - 0.5) * 50),
    dy: Math.round(-10 - next() * 30),
    delay: Math.round(next() * 120),
  }));
}
