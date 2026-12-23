import { ph, t } from '@lingui/core/macro';
import { levelProgress, rewardTier } from '@veroplay/shared';
import { ProgressBar } from './ui/ProgressBar';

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
      <ProgressBar
        className="level-bar-track"
        label={t`Progresso verso il livello ${ph({ next: level + 1 })}`}
        value={current}
        max={needed}
      />
    </div>
  );
}
