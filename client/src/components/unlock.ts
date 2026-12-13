import { ph, plural, t } from '@lingui/core/macro';
import { getMission, type Unlock } from '@veroplay/shared';
import { missionText } from './missionRules';

/** "1 ora e 30 minuti", in the current language. */
export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const hours = plural(h, { one: `# ora`, other: `# ore` });
  const mins = plural(m, { one: `# minuto`, other: `# minuti` });
  return h === 0 ? mins : m === 0 ? hours : t`${hours} e ${ph({ minutes: mins })}`;
}

/** How to unlock an avatar, for players. */
export function unlockHint(unlock: Unlock): string {
  switch (unlock.kind) {
    case 'free':
      return t`Disponibile per tutti`;
    case 'games':
      return plural(unlock.count, { one: `Gioca # partita online`, other: `Gioca # partite online` });
    case 'wins':
      return plural(unlock.count, { one: `Vinci # partita online`, other: `Vinci # partite online` });
    case 'playtime':
      return t`Gioca online per ${ph({ time: formatMinutes(unlock.minutes) })}`;
    case 'mission': {
      const mission = getMission(unlock.missionId);
      return mission ? t`Missione: ${ph({ mission: missionText(mission.goal) })}` : t`Completa una missione`;
    }
  }
}
