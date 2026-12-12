import type { Cell, Mark } from '@veroplay/shared';
import { Circle, X } from 'lucide-react';

export const MARK_NAMES = ['croce', 'cerchio'] as const;

export const markColor = (mark: number) => (mark === 0 ? 'var(--x)' : mark === 1 ? 'var(--o)' : 'transparent');

export function MarkIcon({ mark, size = 18 }: { mark: Mark; size?: number }) {
  const Icon = mark === 0 ? X : Circle;
  return <Icon size={size} strokeWidth={mark === 0 ? 3 : 2.6} className={`mark-${mark}`} aria-label={MARK_NAMES[mark]} />;
}

interface Props {
  board: Cell[];
  winLine: number[] | null;
  disabled: boolean;
  onPlay: (cell: number) => void;
  /** Colore dell'alone attorno al tabellone (giocatore di turno). */
  halo?: string;
}

export function TrisBoard({ board, winLine, disabled, onPlay, halo }: Props) {
  return (
    <div className="tris-board turn-halo" style={{ ['--turn-color' as string]: halo }}>
      {board.map((c, i) => (
        <button
          key={i}
          className={`tris-cell mark-${c ?? 'none'} ${winLine?.includes(i) ? 'win' : ''}`}
          disabled={disabled || c !== null}
          onClick={() => onPlay(i)}
          aria-label={`Casella ${i + 1}${c !== null ? `: ${MARK_NAMES[c]}` : ''}`}
        >
          {c !== null && <MarkIcon mark={c} size={64} />}
        </button>
      ))}
    </div>
  );
}
