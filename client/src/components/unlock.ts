import { ph, plural, t } from '@lingui/core/macro';
import { getMission, type Unlock } from '@veroplay/shared';
import { missionText } from './missionRules';

/** "1 ora e 30 minuti", in the current language. */
export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = plural(h, { one: '# hour', other: '# hours' });
  const mins = plural(m, { one: '# minute', other: '# minutes' });
  return h === 0 ? mins : m === 0 ? hours : t`${hours} and ${ph({ minutes: mins })}`;
}

/** How to unlock an avatar, for players. */
export function unlockHint(unlock: Unlock): string {
  switch (unlock.kind) {
    case 'free':
      return t`Available to everyone`;
    case 'games':
      return plural(unlock.count, { one: 'Play # online game', other: 'Play # online games' });
    case 'wins':
      return plural(unlock.count, { one: 'Win # online game', other: 'Win # online games' });
    case 'playtime':
      return t`Play online for ${ph({ time: formatMinutes(unlock.minutes) })}`;
    case 'mission': {
      const mission = getMission(unlock.missionId);
      return mission ? t`Mission: ${ph({ mission: missionText(mission.goal) })}` : t`Complete a mission`;
    }
  }
}
