import { t, ph, msg } from '@lingui/core/macro';
import type { Cell, Mark } from '@veroplay/shared';
import { Circle, X } from 'lucide-react';
import { playSound, useOnIncrease } from '../../audio';
import { tr } from '../../i18n';
import { Button } from '../../components/ui/Button';

/** Italian keys: translate with t() at render. */
export const MARK_NAMES = [msg`croce`, msg`cerchio`] as const;

export const markColor = (mark: number) => (mark === 0 ? 'var(--x)' : mark === 1 ? 'var(--o)' : 'transparent');

export function MarkIcon({ mark, size = 18 }: { mark: Mark; size?: number }) {
  const Icon = mark === 0 ? X : Circle;
  return (
    <Icon size={size} strokeWidth={mark === 0 ? 3 : 2.6} className={`mark-${mark}`} aria-label={tr(MARK_NAMES[mark])} />
  );
}

interface Props {
  board: Cell[];
  winLine: number[] | null;
  disabled: boolean;
  onPlay: (cell: number) => void;
  /** Color of the glow around the board (current player). */
  halo?: string;
}

export function TicTacToeBoard({ board, winLine, disabled, onPlay, halo }: Props) {
  useOnIncrease(board.filter((c) => c !== null).length, () => playSound('place'));
  return (
    <div className="tictactoe-board turn-halo" style={{ ['--turn-color' as string]: halo }}>
      {board.map((c, i) => (
        <Button
          key={i}
          className={`tictactoe-cell mark-${c ?? 'none'} ${winLine?.includes(i) ? 'win' : ''}`}
          disabled={disabled || c !== null}
          onClick={() => onPlay(i)}
          aria-label={
            c !== null
              ? t`Casella ${ph({ n: i + 1 })}: ${ph({ mark: tr(MARK_NAMES[c]) })}`
              : t`Casella ${ph({ n: i + 1 })}`
          }
        >
          {c !== null && <MarkIcon mark={c} size={64} />}
        </Button>
      ))}
    </div>
  );
}
