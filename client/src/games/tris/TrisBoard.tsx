import type { Cell } from '@veroplay/shared';

export const MARKS = ['✕', '◯'] as const;

interface Props {
  board: Cell[];
  winLine: number[] | null;
  disabled: boolean;
  onPlay: (cell: number) => void;
}

export function TrisBoard({ board, winLine, disabled, onPlay }: Props) {
  return (
    <div className="tris-board">
      {board.map((c, i) => (
        <button
          key={i}
          className={`tris-cell mark-${c ?? 'none'} ${winLine?.includes(i) ? 'win' : ''}`}
          disabled={disabled || c !== null}
          onClick={() => onPlay(i)}
          aria-label={`Casella ${i + 1}${c !== null ? `: ${MARKS[c]}` : ''}`}
        >
          {c !== null && MARKS[c]}
        </button>
      ))}
    </div>
  );
}
