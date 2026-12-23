import { t, ph } from '@lingui/core/macro';
import { DieFace } from '../../components/dice';
import { Button } from '../../components/ui/Button';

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
    <Button
      className={`fk-slot ${selected ? 'selected' : ''} ${useful ? 'useful' : ''} ${rolling ? 'rolling' : ''}`}
      disabled={disabled}
      aria-pressed={selected}
      onClick={onToggle}
      aria-label={selected ? t`Dado ${ph({ n: value })}: messo da parte` : t`Dado ${ph({ n: value })}`}
    >
      <DieFace value={value} rolling={rolling} />
    </Button>
  );
}
