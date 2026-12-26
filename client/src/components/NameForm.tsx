import { Form } from '@base-ui/react/form';
import { t } from '@lingui/core/macro';
import { useState, type FormEvent } from 'react';

import { getName, saveName } from '../net/storage';
import { TextField } from './ui/TextField';
import { Button } from './ui/Button';

export function NameForm({ onDone, cta }: { onDone: (name: string) => void; cta?: string }) {
  const [name, setName] = useState(getName());
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    saveName(name);
    onDone(name.trim());
  }
  return (
    <Form className="card stack" onSubmit={submit}>
      <TextField label={t`What's your name?`} value={name} maxLength={20} autoFocus onValueChange={setName} />
      <Button type="submit" className="btn primary" disabled={!name.trim()}>
        {cta ?? t`Continue`}
      </Button>
    </Form>
  );
}
