import { t, ph } from '@lingui/core/macro';
import { useEffect, useState } from 'react';

/** Cells (of a 3×3 grid) with a pip, by face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** Duration of the roll animation. */
export const FARKLE_ROLL_MS = 650;

/** true while the dice tumble after a new roll (`rolls` grows). */
export function useRolling(rolls: number) {
  const [settled, setSettled] = useState(rolls);
  useEffect(() => {
    if (settled === rolls) return;
    const id = setTimeout(() => setSettled(rolls), rolls > settled ? FARKLE_ROLL_MS : 0);
    return () => clearTimeout(id);
  }, [rolls, settled]);
  return rolls > settled;
}

/** Random faces changing quickly, shown while the dice roll. */
export function useTumble(rolling: boolean, count: number) {
  const random = () => Array.from({ length: count }, () => 1 + Math.floor(Math.random() * 6));
  const [faces, setFaces] = useState(random);
  useEffect(() => {
    if (!rolling) return;
    setFaces(random());
    const id = setInterval(() => setFaces(random()), 80);
    return () => clearInterval(id);
  }, [rolling, count]);
  return faces;
}

/** The face of a die: the 1 has a red pip, as in the illustration. */
export function DieFace({ value, small = false }: { value: number; small?: boolean }) {
  return (
    <i className={`fk-die ${small ? 'small' : ''} v${value}`} role="img" aria-label={String(value)}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={PIPS[value]?.includes(i) ? 'pip' : ''} />
      ))}
    </i>
  );
}

interface DieProps {
  value: number;
  selected: boolean;
  /** The die can score (in at least one group), so it can be chosen. */
  useful: boolean;
  rolling: boolean;
  disabled: boolean;
  onToggle: () => void;
}

/** A die on the table: tap it to set it aside (or put it back). */
export function Die({ value, selected, useful, rolling, disabled, onToggle }: DieProps) {
  return (
    <button
      className={`fk-slot ${selected ? 'selected' : ''} ${useful ? 'useful' : ''} ${rolling ? 'rolling' : ''}`}
      disabled={disabled}
      aria-pressed={selected}
      onClick={onToggle}
      aria-label={selected ? t`Dado ${ph({ n: value })}: messo da parte` : t`Dado ${ph({ n: value })}`}
    >
      <DieFace value={value} />
    </button>
  );
}
