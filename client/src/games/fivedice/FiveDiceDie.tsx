import { ph, t } from '@lingui/core/macro';

/** Cells (of a 3×3 grid) with a pip, by face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** The face of a die; `color` picks one of the five pastel colors (by position). */
export function DieFace({ value, color, small = false }: { value: number; color: number; small?: boolean }) {
  return (
    <i className={`fd-die c${color % 5} ${small ? 'small' : ''}`} role="img" aria-label={String(value)}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIPS[value]?.includes(i) ? 'pip' : ''} />
      ))}
    </i>
  );
}

interface DieProps {
  value: number;
  index: number;
  held: boolean;
  rolling: boolean;
  /** The die can be locked or unlocked now. */
  canHold: boolean;
  onToggle: () => void;
}

/** A die on the tray: tap it to lock it (or unlock it). */
export function Die({ value, index, held, rolling, canHold, onToggle }: DieProps) {
  return (
    <button
      type="button"
      className={`fd-slot ${held ? 'held' : ''} ${rolling && !held ? 'rolling' : ''}`}
      disabled={!canHold}
      aria-pressed={held}
      onClick={(e) => {
        // The tray around the dice rolls them: a tap on a die only locks it.
        e.stopPropagation();
        onToggle();
      }}
      aria-label={held ? t`Dado ${ph({ n: value })}: bloccato` : t`Dado ${ph({ n: value })}`}
    >
      <span className={`fd-ribbon ${held ? '' : 'off'}`} aria-hidden>
        {t`BLOCCATO`}
      </span>
      <DieFace value={value} color={index} />
    </button>
  );
}
