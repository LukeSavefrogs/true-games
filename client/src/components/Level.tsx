import { ph, t } from '@lingui/core/macro';
import { levelProgress, rewardTier } from '@veroplay/shared';
import { ProgressBar } from './ui/ProgressBar';

/** Small "Liv. N" pill, next to a player's name, coloured by the milestone reached. */
export function LevelBadge({ level }: { level: number }) {
  const tier = rewardTier(level);
  return (
    <span className={tier ? `level-badge tier-${tier}` : 'level-badge'} title={t`Level ${level}`}>
      {t`Lv. ${level}`}
    </span>
  );
}

/** Current level and how far the player is towards the next one. */
export function LevelBar({ points }: { points: number }) {
  const { level, current, needed } = levelProgress(points);
  return (
    <div className="level-bar">
      <div className="level-bar-head">
        <b>{t`Level ${level}`}</b>
        <small className="muted">
          {t`${ph({ current })}/${ph({ needed })} points to level ${ph({ next: level + 1 })}`}
        </small>
      </div>
      <ProgressBar
        className="level-bar-track"
        label={t`Progress towards level ${ph({ next: level + 1 })}`}
        value={current}
        max={needed}
      />
    </div>
  );
}
