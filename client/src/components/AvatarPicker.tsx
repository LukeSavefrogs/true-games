import { AVATARS, isUnlocked, unlockHint, unlockProgress, type Progress } from '@veroplay/shared';
import { Check, Lock } from 'lucide-react';
import { useState } from 'react';
import { changeAvatar } from '../net/account';
import { Avatar } from './Avatar';

interface Props {
  username: string;
  /** Equipped avatar id, null for the initial. */
  current: string | null;
  /** Null while loading: everything but the base set shows as locked. */
  progress: Progress | null;
}

const NO_PROGRESS: Progress = { games: 0, wins: 0, playSeconds: 0, missions: [] };

/** Gallery of the avatars: equips the unlocked ones, tells how to get the others. */
export function AvatarPicker({ username, current, progress }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = progress ?? NO_PROGRESS;
  const unlocked = AVATARS.filter((a) => isUnlocked(a.unlock, p)).length;

  async function equip(id: string | null) {
    if (id === current) return;
    setBusy(true);
    setError(null);
    const res = await changeAvatar(id);
    setBusy(false);
    if (!res.ok) setError(res.error);
  }

  return (
    <section className="card stack avatar-section">
      <h2 className="with-icon">
        Avatar <small className="muted">{unlocked}/{AVATARS.length} sbloccati</small>
      </h2>
      <p className="hint">Gioca online per sbloccarne di nuovi: contano le partite, le vittorie e il tempo di gioco.</p>
      {error && <p className="error">{error}</p>}
      <div className="avatar-picker">
        <button
          className={`avatar-option ${current === null ? 'selected' : ''}`}
          disabled={busy}
          aria-pressed={current === null}
          onClick={() => void equip(null)}
        >
          {current === null && <Badge selected />}
          <Avatar id={null} name={username} size={48} />
          Iniziale
        </button>
        {AVATARS.map((a) => {
          const open = isUnlocked(a.unlock, p);
          const selected = a.id === current;
          const { current: done, target } = unlockProgress(a.unlock, p);
          return (
            <button
              key={a.id}
              className={`avatar-option ${selected ? 'selected' : ''} ${open ? '' : 'locked'}`}
              disabled={busy || !open}
              aria-pressed={selected}
              title={open ? a.name : unlockHint(a.unlock)}
              onClick={() => void equip(a.id)}
            >
              {(selected || !open) && <Badge selected={selected} />}
              <Avatar id={a.id} name={a.name} size={48} />
              {a.name}
              {!open && (
                <>
                  <small>{unlockHint(a.unlock)}</small>
                  <span className="avatar-progress" aria-hidden>
                    <span style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Badge({ selected }: { selected: boolean }) {
  return (
    <span className="avatar-badge" aria-hidden>
      {selected ? <Check size={14} /> : <Lock size={12} />}
    </span>
  );
}
