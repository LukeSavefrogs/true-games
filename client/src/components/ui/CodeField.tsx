import { Input } from '@base-ui/react/input';
import { t } from '@lingui/core/macro';

/** The 4-letter code of a room. */
export function CodeField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <Input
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
