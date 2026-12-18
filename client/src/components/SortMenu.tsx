import { ph, t } from '@lingui/core/macro';
import { ArrowUpDown, Check } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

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
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value)?.label ?? '';

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div className="sort-menu" ref={ref}>
      <button
        type="button"
        className="sort-toggle"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t`Ordina: ${ph({ order: current })}`}
        onClick={() => setOpen((o) => !o)}
      >
        <ArrowUpDown size={16} aria-hidden /> {current}
      </button>
      {open && (
        <div className="sort-list" id={listId} role="group" aria-label={t`Ordina i giochi`}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={o.value === value}
              disabled={o.disabled}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              <Check size={16} className="sort-check" /> {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
