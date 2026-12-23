import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import type { ReactNode } from 'react';

export interface ChoiceOption<T> {
  value: T;
  label: ReactNode;
  /** Read by screen readers and shown on hover, when the label is an icon or short. */
  name?: string;
  /** More about it, shown on hover. */
  title?: string;
  lang?: string;
  className?: string;
  disabled?: boolean;
}

interface Props<T> {
  /** What is chosen, for screen readers. */
  label: string;
  options: readonly ChoiceOption<T>[];
  /** The chosen one, or null for none yet. */
  value: T | null;
  onChange: (value: T) => void;
  /** `segmented` for a few joined options, `chips` for many. */
  className?: string;
  disabled?: boolean;
  /** On the screen while playing: the arrow keys stay to the game, instead of moving between the options. */
  inGame?: boolean;
}

/** Base UI replaces an empty value with one of its own. */
const key = (value: string | number) => `=${value}`;

/** Pick one of a few options, all in sight. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className = 'segmented',
  disabled,
  inGame = false,
}: Props<T>) {
  const toggles = options.map((o) => {
    const active = o.value === value;
    return (
      <Toggle
        key={o.value}
        value={key(o.value)}
        className={[active && 'active', o.className].filter(Boolean).join(' ') || undefined}
        pressed={active}
        disabled={disabled || o.disabled}
        aria-label={o.name}
        title={o.title ?? o.name}
        lang={o.lang}
        // A tap on the one already chosen leaves it chosen.
        onPressedChange={(pressed) => pressed && onChange(o.value)}
      >
        {o.label}
      </Toggle>
    );
  });
  if (inGame)
    return (
      // biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own border and spacing
      <div className={className} role="group" aria-label={label}>
        {toggles}
      </div>
    );
  return (
    <ToggleGroup
      className={className}
      aria-label={label}
      value={value === null ? [] : [key(value)]}
      disabled={disabled}
    >
      {toggles}
    </ToggleGroup>
  );
}
