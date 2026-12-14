import { ph, t } from '@lingui/core/macro';
import { levelProgress, rewardTier } from '@veroplay/shared';

/** Small "Liv. N" pill, next to a player's name, coloured by the milestone reached. */
export function LevelBadge({ level }: { level: number }) {
  const tier = rewardTier(level);
  return (
    <span className={tier ? `level-badge tier-${tier}` : 'level-badge'} title={t`Livello ${level}`}>
      {t`Liv. ${level}`}
    </span>
  );
}

/** Current level and how far the player is towards the next one. */
export function LevelBar({ points }: { points: number }) {
  const { level, current, needed } = levelProgress(points);
  return (
    <div className="level-bar">
      <div className="level-bar-head">
        <b>{t`Livello ${level}`}</b>
        <small className="muted">
          {t`${ph({ current })}/${ph({ needed })} punti al livello ${ph({ next: level + 1 })}`}
        </small>
      </div>
      <span
        className="level-bar-track"
        role="progressbar"
        aria-label={t`Progresso verso il livello ${ph({ next: level + 1 })}`}
        aria-valuemin={0}
        aria-valuemax={needed}
        aria-valuenow={current}
      >
        <span style={{ width: `${(current / needed) * 100}%` }} />
      </span>
    </div>
  );
}
