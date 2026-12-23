import { Menu } from '@base-ui/react/menu';
import { ph, t } from '@lingui/core/macro';
import { ArrowUpDown, Check } from 'lucide-react';

export interface SortOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

/** Button showing the current order, with a drop-down list of the sort criteria. */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SortOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const current = options.find((o) => o.value === value)?.label ?? '';

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="sort-toggle" aria-label={t`Ordina: ${ph({ order: current })}`}>
        <ArrowUpDown size={16} aria-hidden /> {current}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} collisionPadding={8}>
          <Menu.Popup className="sort-list" aria-label={t`Ordina i giochi`}>
            <Menu.RadioGroup value={value} onValueChange={(v) => onChange(v as T)}>
              {options.map((o) => (
                <Menu.RadioItem key={o.value} value={o.value} disabled={o.disabled} closeOnClick className="sort-item">
                  <Menu.RadioItemIndicator keepMounted className="sort-check">
                    <Check size={16} />
                  </Menu.RadioItemIndicator>
                  {o.label}
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
