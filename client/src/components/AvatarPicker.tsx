import { ph, t } from '@lingui/core/macro';
import { AVATARS, isUnlocked, unlockProgress, type Progress } from '@veroplay/shared';
import { Check, Lock } from 'lucide-react';
import { useState } from 'react';
import { Choice } from './ui/Choice';
import { tError, tr } from '../i18n';
import { changeAvatar } from '../net/account';
import { Avatar } from './Avatar';
import { CollapsibleCard } from './CollapsibleCard';
import { unlockHint } from './unlock';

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
  const p = progress ?? NO_PROGRESS;
  const unlocked = AVATARS.filter((a) => isUnlocked(a.unlock, p)).length;

  return (
    <CollapsibleCard
      id="avatars"
      className="avatar-section"
      title={
        <>
          Avatar <small className="muted">{t`${ph({ n: unlocked })}/${ph({ total: AVATARS.length })} sbloccati`}</small>
        </>
      }
    >
      <p className="hint">
        {t`Gioca online per sbloccarne di nuovi: contano le partite, le vittorie, il tempo di gioco e le missioni.`}
      </p>
      <AvatarGrid username={username} current={current} avatars={AVATARS} progress={p} />
    </CollapsibleCard>
  );
}

interface GridProps {
  username: string;
  /** Equipped avatar id, null for the initial. */
  current: string | null;
  avatars: readonly (typeof AVATARS)[number][];
  progress?: Progress;
}

/** Equips one of the avatars, or the initial of the name. */
export function AvatarGrid({ username, current, avatars, progress: p = NO_PROGRESS }: GridProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function equip(id: string | null) {
    if (id === current) return;
    setBusy(true);
    setError(null);
    const res = await changeAvatar(id);
    setBusy(false);
    if (!res.ok) setError(tError(res));
  }

  return (
    <>
      {error && <p className="error">{error}</p>}
      <Choice
        className="avatar-picker"
        label={t`Avatar`}
        disabled={busy}
        options={[
          {
            value: '',
            className: `avatar-option ${current === null ? 'selected' : ''}`,
            label: (
              <>
                {current === null && <Badge selected />}
                <Avatar id={null} name={username} size={48} />
                {t`Iniziale`}
              </>
            ),
          },
          ...avatars.map((a) => {
            const open = isUnlocked(a.unlock, p);
            const selected = a.id === current;
            const { current: done, target } = unlockProgress(a.unlock, p);
            return {
              value: a.id as string,
              className: `avatar-option ${selected ? 'selected' : ''} ${open ? '' : 'locked'}`,
              disabled: !open,
              title: unlockHint(a.unlock),
              label: (
                <>
                  {(selected || !open) && <Badge selected={selected} />}
                  <Avatar id={a.id} name={tr(a.name)} size={48} />
                  {tr(a.name)}
                  {open && a.unlock.kind !== 'free' && <small className="avatar-goal">{unlockHint(a.unlock)}</small>}
                  {!open && (
                    <>
                      <small>{unlockHint(a.unlock)}</small>
                      <span className="avatar-progress" aria-hidden>
                        <span style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
                      </span>
                    </>
                  )}
                </>
              ),
            };
          }),
        ]}
        value={current ?? ''}
        onChange={(id) => void equip(id || null)}
      />
    </>
  );
}

function Badge({ selected }: { selected: boolean }) {
  return (
    <span className="avatar-badge" aria-hidden>
      {selected ? <Check size={14} /> : <Lock size={12} />}
    </span>
  );
}
