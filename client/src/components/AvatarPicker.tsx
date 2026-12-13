import { t, plural, ph } from '@lingui/core/macro';
import { AVATARS, isUnlocked, unlockProgress, type Progress, type Unlock } from '@veroplay/shared';
import { Check, Lock } from 'lucide-react';
import { useState } from 'react';
import { tError, tr } from '../i18n';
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

/** "1 ora e 30 minuti", in the current language. */
function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = plural(h, { one: `# ora`, other: `# ore` });
  const mins = plural(m, { one: `# minuto`, other: `# minuti` });
  return h === 0 ? mins : m === 0 ? hours : t`${hours} e ${ph({ minutes: mins })}`;
}

/** How to unlock an avatar, for players. */
function unlockHint(unlock: Unlock): string {
  switch (unlock.kind) {
    case 'free':
      return t`Disponibile per tutti`;
    case 'games':
      return plural(unlock.count, { one: `Gioca # partita online`, other: `Gioca # partite online` });
    case 'wins':
      return plural(unlock.count, { one: `Vinci # partita online`, other: `Vinci # partite online` });
    case 'playtime':
      return t`Gioca online per ${ph({ time: formatMinutes(unlock.minutes) })}`;
    case 'mission':
      return tr(unlock.label);
  }
}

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
    if (!res.ok) setError(tError(res));
  }

  return (
    <section className="card stack avatar-section">
      <h2 className="with-icon">
        Avatar{' '}
        <small className="muted">{t`${ph({ n: unlocked })}/${ph({ total: AVATARS.length })} sbloccati`}</small>
      </h2>
      <p className="hint">
        {t`Gioca online per sbloccarne di nuovi: contano le partite, le vittorie e il tempo di gioco.`}
      </p>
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
          {t`Iniziale`}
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
              title={open ? tr(a.name) : unlockHint(a.unlock)}
              onClick={() => void equip(a.id)}
            >
              {(selected || !open) && <Badge selected={selected} />}
              <Avatar id={a.id} name={tr(a.name)} size={48} />
              {tr(a.name)}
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
