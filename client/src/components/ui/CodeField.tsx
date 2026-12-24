import { Field } from '@base-ui/react/field';
import { Input } from '@base-ui/react/input';
import { t } from '@lingui/core/macro';

interface Props {
  value: string;
  onChange: (code: string) => void;
  /** Shown above the field; without it, only screen readers get a name for it. */
  label?: string;
}

/** The 4-letter code of a room. */
export function CodeField({ value, onChange, label }: Props) {
  const input = (
    <Input
      className="code-input"
      aria-label={label ? undefined : t`Codice della stanza`}
      placeholder={t`CODICE`}
      value={value}
      maxLength={4}
      autoComplete="off"
      onValueChange={(code) => onChange(code.toUpperCase())}
    />
  );
  if (!label) return input;
  return (
    <Field.Root className="contents">
      <Field.Label>{label}</Field.Label>
      {input}
    </Field.Root>
  );
}
