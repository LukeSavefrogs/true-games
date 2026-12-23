import { Tabs } from '@base-ui/react/tabs';
import type { ReactNode } from 'react';

interface Props<T> {
  /** What the tabs are about, for screen readers. */
  label: string;
  tabs: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /** What the chosen tab shows. */
  children: ReactNode;
}

/** Tabs in a row, with the content of the chosen one below. */
export function SwitchTabs<T extends string | number>({
  label,
  tabs,
  value,
  onChange,
  className = 'segmented',
  children,
}: Props<T>) {
  return (
    <Tabs.Root className="contents" value={value} onValueChange={(v) => onChange(v as T)}>
      <Tabs.List className={className} aria-label={label}>
        {tabs.map((tab) => (
          <Tabs.Tab key={tab.value} value={tab.value} className={({ active }) => (active ? 'active' : undefined)}>
            {tab.label}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel className="contents" value={value}>
        {children}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
