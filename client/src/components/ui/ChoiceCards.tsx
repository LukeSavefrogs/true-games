import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import type { OptionStep } from '@veroplay/shared';
import { BookOpen, Brush, Check, Copy, type LucideIcon, MessageCircle, PenLine, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';

const ICONS: Record<OptionStep['icon'], LucideIcon> = {
  write: PenLine,
  draw: Brush,
  copy: Copy,
  reveal: BookOpen,
  guess: MessageCircle,
  win: Trophy,
};

interface Props<T> {
  label: ReactNode;
  options: readonly {
    value: T;
    label: ReactNode;
    tagline?: ReactNode;
    steps: readonly { icon: OptionStep['icon']; text: ReactNode }[];
  }[];
  value: T;
  /** Without it the cards can only be read. */
  onChange?: (value: T) => void;
}

/** Pick one of a few options, each on its card: the chosen one explains itself. */
export function ChoiceCards<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <fieldset className="choice-cards">
      <legend>{label}</legend>
      <RadioGroup value={value} readOnly={!onChange} onValueChange={(v) => onChange?.(v as T)}>
        {options.map((o) => (
          // biome-ignore lint/a11y/noLabelWithoutControl: the radio brings its own input
          <label key={o.value} className="choice-card">
            <span className="choice-card-head">
              <b>{o.label}</b>
              <Radio.Root value={o.value} className="check round">
                <Radio.Indicator className="check-mark">
                  <Check size={14} strokeWidth={3.5} />
                </Radio.Indicator>
              </Radio.Root>
            </span>
            {o.tagline && <em>{o.tagline}</em>}
            {o.value === value && (
              <ol>
                {o.steps.map((step, i) => {
                  const Icon = ICONS[step.icon];
                  return (
                    <li key={i}>
                      <Icon size={20} aria-hidden />
                      <span>{step.text}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
