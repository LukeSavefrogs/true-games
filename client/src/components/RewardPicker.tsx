import { ph, t } from '@lingui/core/macro';
import { FRAMES, TITLES, isRewardUnlocked, nextRewardLevel, type Account } from '@veroplay/shared';
import { Check, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Choice, type ChoiceOption } from './ui/Choice';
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
      <Choice
        className="avatar-picker title-picker"
        label={t`Titolo`}
        disabled={busy}
        options={[
          option(null, account.title === null, false, <span className="player-title">{t`Nessuno`}</span>),
          ...TITLES.map((r) =>
            option(
              r.id,
              account.title === r.id,
              !isRewardUnlocked(r, lv),
              <>
                <PlayerTitle id={r.id} />
                <small>{lockedHint(r.level)}</small>
              </>,
            ),
          ),
        ]}
        value={account.title ?? ''}
        onChange={(id) => void wear('title', id || null)}
      />

      <h3 className="reward-heading">{t`Cornice`}</h3>
      <Choice
        className="avatar-picker"
        label={t`Cornice`}
        disabled={busy}
        options={[
          option(
            null,
            account.frame === null,
            false,
            <>
              <Avatar id={account.avatar} name={account.username} size={48} />
              {t`Nessuna`}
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
        onChange={(id) => void wear('frame', id || null)}
      />
    </CollapsibleCard>
  );
}

/** A title or a frame to pick, with its mark; null for none. */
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
