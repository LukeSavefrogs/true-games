import { Switch } from '@base-ui/react/switch';
import type { ReactNode } from 'react';

interface Props {
  checked: boolean;
  onChange?: (on: boolean) => void;
  disabled?: boolean;
  /** What it turns on, with a few words about it if needed. */
  children: ReactNode;
}

/** A setting to turn on and off, with its text beside. */
export function SwitchRow({ checked, onChange, disabled, children }: Props) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the switch brings its own input
    <label className="game-option">
      <Switch.Root className="switch" checked={checked} disabled={disabled} onCheckedChange={(on) => onChange?.(on)}>
        <Switch.Thumb className="switch-thumb" />
      </Switch.Root>
      <span>{children}</span>
    </label>
  );
}
