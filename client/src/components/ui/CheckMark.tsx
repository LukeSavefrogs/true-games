import { Checkbox } from '@base-ui/react/checkbox';
import { Check } from 'lucide-react';

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** For screen readers, when the text of the label around is not enough. */
  name?: string;
}

/** The box to tick in a row of a list: the row is its label. */
export function CheckMark({ checked, onChange, disabled, name }: Props) {
  return (
    <Checkbox.Root
      className="check"
      checked={checked}
      disabled={disabled}
      aria-label={name}
      onCheckedChange={(on) => onChange(on)}
    >
      <Checkbox.Indicator className="check-mark">
        <Check size={14} strokeWidth={3.5} />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}
