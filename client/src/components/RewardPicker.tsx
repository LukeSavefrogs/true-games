import { ph, t } from '@lingui/core/macro';
import { FRAMES, TITLES, isRewardUnlocked, nextRewardLevel, type Account } from '@veroplay/shared';
import { Check, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { tError, tr } from '../i18n';
import { changeReward } from '../net/account';
import { Avatar } from './Avatar';
import { CollapsibleCard } from './CollapsibleCard';
import { PlayerTitle } from './PlayerTitle';

interface Props {
  account: Account;
  /** Null while loading: everything shows as locked. */
  level: number | null;
}

/** Titles and frames unlocked by level: wear any title with any frame. */
export function RewardPicker({ account, level }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lv = level ?? 0;
  const unlocked = TITLES.filter((r) => isRewardUnlocked(r, lv)).length;
  const next = level === null ? null : nextRewardLevel(level);

  async function wear(kind: 'title' | 'frame', id: string | null) {
    if (id === account[kind]) return;
    setBusy(true);
    setError(null);
    const res = await changeReward(kind, id);
    setBusy(false);
    if (!res.ok) setError(tError(res));
  }

  const lockedHint = (n: number) => t`Livello ${ph({ level: n })}`;

  return (
    <CollapsibleCard
      id="rewards"
      className="avatar-section reward-section"
      title={
        <>
          {t`Titoli e cornici`}{' '}
          <small className="muted">{t`${ph({ n: unlocked })}/${ph({ total: TITLES.length })} sbloccati`}</small>
        </>
      }
    >
      <p className="hint">
        {next === null && level !== null
          ? t`Hai sbloccato tutto: sei una leggenda!`
          : t`Salendo di livello sblocchi un titolo e una cornice ogni traguardo: puoi abbinarli come vuoi.`}
        {next !== null && ` ${t`Il prossimo al livello ${ph({ level: next })}.`}`}
      </p>
      {error && <p className="error">{error}</p>}

      <h3 className="reward-heading">{t`Titolo`}</h3>
      <div className="avatar-picker title-picker">
        <Option selected={account.title === null} disabled={busy} onClick={() => void wear('title', null)}>
          <span className="player-title">{t`Nessuno`}</span>
        </Option>
        {TITLES.map((r) => {
          const open = isRewardUnlocked(r, lv);
          return (
            <Option
              key={r.id}
              selected={account.title === r.id}
              locked={!open}
              disabled={busy || !open}
              onClick={() => void wear('title', r.id)}
            >
              <PlayerTitle id={r.id} />
              <small>{lockedHint(r.level)}</small>
            </Option>
          );
        })}
      </div>

      <h3 className="reward-heading">{t`Cornice`}</h3>
      <div className="avatar-picker">
        <Option selected={account.frame === null} disabled={busy} onClick={() => void wear('frame', null)}>
          <Avatar id={account.avatar} name={account.username} size={48} />
          {t`Nessuna`}
        </Option>
        {FRAMES.map((r) => {
          const open = isRewardUnlocked(r, lv);
          return (
            <Option
              key={r.id}
              selected={account.frame === r.id}
              locked={!open}
              disabled={busy || !open}
              onClick={() => void wear('frame', r.id)}
            >
              <Avatar id={account.avatar} name={account.username} size={48} frame={r.id} />
              {tr(r.name)}
              <small>{lockedHint(r.level)}</small>
            </Option>
          );
        })}
      </div>
    </CollapsibleCard>
  );
}

interface OptionProps {
  selected: boolean;
  locked?: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}

function Option({ selected, locked = false, disabled, onClick, children }: OptionProps) {
  return (
    <button
      className={`avatar-option ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}`}
      disabled={disabled}
      aria-pressed={selected}
      onClick={onClick}
    >
      {(selected || locked) && (
        <span className="avatar-badge" aria-hidden>
          {selected ? <Check size={14} /> : <Lock size={12} />}
        </span>
      )}
      {children}
    </button>
  );
}
