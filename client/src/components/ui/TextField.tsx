import { Field } from '@base-ui/react/field';
import type { ReactElement, ReactNode } from 'react';

interface Props extends Field.Control.Props {
  label: ReactNode;
  labelClassName?: string;
  /** What is wrong with the text; the browser's own checks (e.g. an email) show by themselves. */
  error?: string | null;
  /** In place of the plain input, e.g. a password. */
  control?: ReactElement;
}

/** A line of text to write, with its label above and its error below. */
export function TextField({ label, labelClassName, error, control, ...input }: Props) {
  return (
    <Field.Root className="contents" invalid={error ? true : undefined}>
      <Field.Label className={labelClassName}>{label}</Field.Label>
      {control ?? <Field.Control {...input} />}
      {error ? (
        <Field.Error className="error" match>
          {error}
        </Field.Error>
      ) : (
        <Field.Error className="error" />
      )}
    </Field.Root>
  );
}
