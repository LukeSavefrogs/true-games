import { t } from '@lingui/core/macro';
import { useState, type FormEvent } from 'react';

import { getName, saveName } from '../net/storage';

export function NameForm({ onDone, cta }: { onDone: (name: string) => void; cta?: string }) {
  const [name, setName] = useState(getName());
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    saveName(name);
    onDone(name.trim());
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <label htmlFor="name">{t`Come ti chiami?`}</label>
      <input id="name" value={name} maxLength={20} autoFocus onChange={(e) => setName(e.target.value)} />
      <button className="btn primary" disabled={!name.trim()}>
        {cta ?? t`Continua`}
      </button>
    </form>
  );
}
