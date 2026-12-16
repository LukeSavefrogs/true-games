import './dice.css';

/** Cells (of a 3×3 grid) with a pip, by face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface DieFaceProps {
  value: number;
  /** Small, for tables and examples. */
  small?: boolean;
  /** Tumbles: shown right after a roll. */
  rolling?: boolean;
  /** Edge in the player's color (`--c`), to show who rolled. */
  tinted?: boolean;
}

/** The face of a die: ivory with dark pips, the same in every game and theme. */
export function DieFace({ value, small = false, rolling = false, tinted = false }: DieFaceProps) {
  const classes = ['die', small && 'small', rolling && 'rolling', tinted && 'tinted'].filter(Boolean).join(' ');
  return (
    <i className={classes} role="img" aria-label={String(value)}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIPS[value]?.includes(i) ? 'pip' : ''} />
      ))}
    </i>
  );
}
