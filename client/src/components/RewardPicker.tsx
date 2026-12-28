import { ph, t } from '@lingui/core/macro';
import { FRAMES, isRewardUnlocked, nextRewardLevel, type Account } from '@veroplay/shared';
import { Check, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Choice, type ChoiceOption } from './ui/Choice';
import { tError, tr } from '../i18n';
import { changeFrame } from '../net/account';
import { Avatar } from './Avatar';
import { CollapsibleCard } from './CollapsibleCard';

interface Props {
  account: Account;
  /** Null while loading: everything shows as locked. */
  level: number | null;
}

/** Avatar frames unlocked by level. */
export function RewardPicker({ account, level }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lv = level ?? 0;
  const unlocked = FRAMES.filter((r) => isRewardUnlocked(r, lv)).length;
  const next = level === null ? null : nextRewardLevel(level);

  async function wear(id: string | null) {
    if (id === account.frame) return;
    setBusy(true);
    setError(null);
    const res = await changeFrame(id);
    setBusy(false);
    if (!res.ok) setError(tError(res));
  }

  const lockedHint = (n: number) => t`Level ${ph({ level: n })}`;

  return (
    <CollapsibleCard
      id="rewards"
      className="avatar-section"
      title={
        <>
          {t`Frames`}{' '}
          <small className="muted">{t`${ph({ n: unlocked })}/${ph({ total: FRAMES.length })} unlocked`}</small>
        </>
      }
    >
      <p className="hint">
        {next === null && level !== null
          ? t`You unlocked everything: you're a legend!`
          : t`Level up to unlock a new frame for your avatar at each milestone.`}
        {next !== null && ` ${t`The next one at level ${ph({ level: next })}.`}`}
      </p>
      {error && <p className="error">{error}</p>}

      <Choice
        className="avatar-picker"
        label={t`Frames`}
        disabled={busy}
        options={[
          option(
            null,
            account.frame === null,
            false,
            <>
              <Avatar id={account.avatar} name={account.username} size={48} />
              {t({ message: 'None', context: 'feminine' })}
            </>,
          ),
          ...FRAMES.map((r) =>
            option(
              r.id,
              account.frame === r.id,
              !isRewardUnlocked(r, lv),
              <>
                <Avatar id={account.avatar} name={account.username} size={48} frame={r.id} />
                {tr(r.name)}
                <small>{lockedHint(r.level)}</small>
              </>,
            ),
          ),
        ]}
        value={account.frame ?? ''}
        onChange={(id) => void wear(id || null)}
      />
    </CollapsibleCard>
  );
}

/** A frame to pick, with its mark; null for none. */
function option(id: string | null, selected: boolean, locked: boolean, content: ReactNode): ChoiceOption<string> {
  return {
    value: id ?? '',
    className: `avatar-option ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}`,
    disabled: locked,
    label: (
      <>
        {(selected || locked) && (
          <span className="avatar-badge" aria-hidden>
            {selected ? <Check size={14} /> : <Lock size={12} />}
          </span>
        )}
        {content}
      </>
    ),
  };
}
