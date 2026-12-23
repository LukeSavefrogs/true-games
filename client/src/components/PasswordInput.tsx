import { Field } from '@base-ui/react/field';
import { t } from '@lingui/core/macro';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Button } from './ui/Button';

/** Password with a button to show or hide what was typed: it goes inside a TextField. */
export function PasswordInput(props: Omit<Field.Control.Props, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-input">
      <Field.Control
        {...props}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <Button
        aria-label={visible ? t`Nascondi password` : t`Mostra password`}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOff size={20} /> : <Eye size={20} />}
      </Button>
    </div>
  );
}
