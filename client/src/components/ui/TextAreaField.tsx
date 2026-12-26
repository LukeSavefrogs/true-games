import { Field } from '@base-ui/react/field';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** How long after the last key the text is given out. */
const PAUSE_MS = 400;

interface Props {
  label: ReactNode;
  value: string;
  max: number;
  placeholder?: string;
  /** Called when the writing pauses, not at every key. */
  onChange: (value: string) => void;
}

/** A longer text, on more lines. What is being written stays as it is, even if it's kept tidied up. */
export function TextAreaField({ label, value, max, placeholder, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(onChange);
  latest.current = onChange;
  const send = useRef(() => {
    clearTimeout(timer.current);
    if (pending.current !== null) latest.current(pending.current);
    pending.current = null;
  }).current;
  useEffect(() => send, [send]);
  return (
    <Field.Root className="contents">
      <Field.Label>{label}</Field.Label>
      <Field.Control
        render={<textarea rows={3} />}
        value={draft ?? value}
        maxLength={max}
        placeholder={placeholder}
        onValueChange={(text) => {
          setDraft(text);
          pending.current = text;
          clearTimeout(timer.current);
          timer.current = setTimeout(send, PAUSE_MS);
        }}
        onBlur={() => {
          send();
          setDraft(null);
        }}
      />
    </Field.Root>
  );
}
