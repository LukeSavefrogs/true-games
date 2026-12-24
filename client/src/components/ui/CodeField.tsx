import { Input } from '@base-ui/react/input';
import { t } from '@lingui/core/macro';
import type { Ref } from 'react';

interface Props {
  value: string;
  onChange: (code: string) => void;
  ref?: Ref<HTMLInputElement>;
}

/** The 4-letter code of a room. */
export function CodeField({ value, onChange, ref }: Props) {
  return (
    <Input
      ref={ref}
      className="code-input"
      aria-label={t`Codice della stanza`}
      placeholder={t`CODICE`}
      value={value}
      maxLength={4}
      autoComplete="off"
      onValueChange={(code) => onChange(code.toUpperCase())}
    />
  );
}
