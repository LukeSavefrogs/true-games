import { Select } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props<T> {
  /** Text above the list; without it, `name` says what is chosen. */
  label?: ReactNode;
  name?: string;
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange?: (value: T) => void;
  disabled?: boolean;
}

/** Pick one of several options from a list that opens on demand. */
export function SelectField<T extends string | number>({ label, name, options, value, onChange, disabled }: Props<T>) {
  return (
    <Select.Root
      items={options}
      value={value}
      disabled={disabled}
      modal={false}
      onValueChange={(v) => onChange?.(v as T)}
    >
      {label && <Select.Label>{label}</Select.Label>}
      <Select.Trigger className="select" aria-label={name}>
        <Select.Value className="select-value" />
        <Select.Icon className="select-icon">
          <ChevronDown size={16} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false} sideOffset={4} collisionPadding={8}>
          <Select.Popup className="select-list">
            <Select.List>
              {options.map((o) => (
                <Select.Item key={o.value} value={o.value} className="select-item">
                  <Select.ItemText>{o.label}</Select.ItemText>
                  <Select.ItemIndicator className="select-check">
                    <Check size={16} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
