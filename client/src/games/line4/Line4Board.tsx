import { msg, ph, t } from '@lingui/core/macro';
import { line4FreeRow, type Disc, type Line4State } from '@veroplay/shared';
import { playSound, reducedMotion, useOnIncrease } from '../../audio';
import { tr } from '../../i18n';
import { Button } from '../../components/ui/Button';

/** English keys: translate with t() at render. */
export const DISC_NAMES = [msg({ message: 'Pink', context: 'in a sentence' }), msg`yellow`] as const;

export const discColor = (disc: number) => (disc === 0 ? 'var(--l4-0)' : disc === 1 ? 'var(--l4-1)' : 'transparent');

export function DiscIcon({ disc, size = 18 }: { disc: Disc; size?: number }) {
  return (
    <i
      className={`l4-icon l4-p${disc}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={tr(DISC_NAMES[disc])}
    />
  );
}

interface Props {
  state: Pick<Line4State, 'board' | 'cols' | 'rows' | 'last' | 'removed' | 'winLine' | 'moves'>;
  disabled: boolean;
  onPlay: (col: number) => void;
  /** Color of the glow around the board (current player). */
  halo?: string;
}

/**
 * The grid, one button per column: the disc falls to the lowest free slot.
 * After a row is removed every disc slides down one row.
 */
export function Line4Board({ state, disabled, onPlay, halo }: Props) {
  const { board, cols, rows, last, removed, winLine } = state;
  const fell = removed.length > 0;
  // The disc lands at the end of its fall (see l4-drop in line4.css).
  useOnIncrease(state.moves, () => {
    const fall = last === null || fell || reducedMotion() ? 0 : rows - Math.floor(last / cols);
    playSound('disc', fall ? (0.12 + fall * 0.05) * 1000 : 0);
  });
  return (
    <div
      // A new key after a removal replays the slide of all the discs.
      key={fell ? `fall-${state.moves}` : 'board'}
      className={`l4-board turn-halo ${fell ? 'fell' : ''}`}
      style={{ ['--turn-color' as string]: halo, ['--cols' as string]: cols, ['--rows' as string]: rows }}
    >
      {Array.from({ length: cols }, (_, c) => {
        const full = line4FreeRow(board, state, c) < 0;
        return (
          <Button
            key={c}
            className="l4-col"
            disabled={disabled || full}
            onClick={() => onPlay(c)}
            aria-label={full ? t`Column ${ph({ n: c + 1 })}: full` : t`Column ${ph({ n: c + 1 })}`}
          >
            {Array.from({ length: rows }, (_, i) => {
              const r = rows - 1 - i;
              const cell = r * cols + c;
              const disc = board[cell];
              return (
                <span key={r} className="l4-slot">
                  {disc !== null && (
                    <i
                      key={cell === last && !fell ? `last-${state.moves}` : 'disc'}
                      className={`l4-disc l4-p${disc} ${cell === last ? 'last' : ''} ${winLine?.includes(cell) ? 'win' : ''}`}
                      style={{ ['--fall' as string]: rows - r }}
                    />
                  )}
                </span>
              );
            })}
          </Button>
        );
      })}
    </div>
  );
}
