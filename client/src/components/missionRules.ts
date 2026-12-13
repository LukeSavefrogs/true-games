import { ph, plural, t } from '@lingui/core/macro';
import type { Goal } from '@veroplay/shared';
import { findGame } from '../games';
import { tr } from '../i18n';
import { formatMinutes } from './unlock';

/** "1 minuto e 30 secondi", in the current language. */
export function formatSeconds(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (s === 0) return formatMinutes(m);
  const secs = plural(s, { one: `# secondo`, other: `# secondi` });
  return m === 0 ? secs : t`${ph({ minutes: formatMinutes(m) })} e ${ph({ seconds: secs })}`;
}

const gameName = (id: string) => {
  const game = findGame(id);
  return game ? tr(game.name) : id;
};

/** What a mission asks, for players. */
export function missionText(goal: Goal): string {
  switch (goal.kind) {
    case 'games':
      return goal.gameId
        ? t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'gioca # partita', other: 'gioca # partite' })}`
        : plural(goal.count, { one: 'Gioca # partita online', other: 'Gioca # partite online' });
    case 'wins':
      return goal.gameId
        ? t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'vinci # partita', other: 'vinci # partite' })}`
        : plural(goal.count, { one: 'Vinci # partita online', other: 'Vinci # partite online' });
    case 'playtime':
      return t`Gioca online per ${ph({ time: formatMinutes(goal.minutes) })}`;
    case 'variety':
      return plural(goal.count, { one: 'Gioca a # gioco', other: 'Gioca a # giochi diversi' });
    case 'fastWin':
      return t`${ph({ game: gameName(goal.gameId) })}: vinci una partita entro ${ph({ time: formatSeconds(goal.seconds) })}`;
    case 'challenges':
      return plural(goal.count, { one: 'Completa # sfida a tempo', other: 'Completa # sfide a tempo' });
    case 'masteries':
      return plural(goal.count, {
        one: 'Diventa maestro di # gioco (10 vittorie)',
        other: 'Diventa maestro di # giochi (10 vittorie ciascuno)',
      });
    case 'dailies':
      return plural(goal.count, { one: 'Completa # missione giornaliera', other: 'Completa # missioni giornaliere' });
  }
}
