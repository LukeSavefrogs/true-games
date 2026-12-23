import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, plural, t } from '@lingui/core/macro';
import { GAME_PACE, type Goal, type SoloResultGameId, type WinnableGameId } from '@veroplay/shared';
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

/**
 * How each single-player game names its score and levels in missions. Every
 * game in SOLO_RESULT_GAMES needs a line here.
 */
const SOLO_TEXTS: Record<
  SoloResultGameId,
  { total: (n: number) => string; best: (n: number) => string; levels: Record<string, MessageDescriptor> }
> = {
  snake: {
    total: (n) => plural(n, { one: 'mangia # frutto in totale', other: 'mangia # frutti in totale' }),
    best: (n) => plural(n, { one: 'mangia # frutto in una partita', other: 'mangia # frutti in una partita' }),
    levels: { classic: msg`Classica`, easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile` },
  },
  sudoku: {
    total: (n) => plural(n, { one: 'trova # numero in totale', other: 'trova # numeri in totale' }),
    best: (n) => plural(n, { one: 'trova # numero in una partita', other: 'trova # numeri in una partita' }),
    levels: { easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile`, master: msg`Master` },
  },
  solitaire: {
    total: (n) =>
      plural(n, { one: 'metti # carta sulle scale in totale', other: 'metti # carte sulle scale in totale' }),
    best: (n) =>
      plural(n, { one: 'metti # carta sulle scale in una partita', other: 'metti # carte sulle scale in una partita' }),
    levels: { 1: msg`pescando 1 carta`, 3: msg`pescando 3 carte` },
  },
  // The score of a game is its biggest tile.
  '2048': {
    total: (n) => t`somma ${ph({ n })} con le tessere più alte di ogni partita`,
    best: (n) => t`crea la tessera ${ph({ n })}`,
    levels: {},
  },
  // The score of a game is its moves.
  fifteen: {
    total: (n) => plural(n, { one: 'fai # mossa in totale', other: 'fai # mosse in totale' }),
    best: (n) => plural(n, { one: 'fai # mossa in una partita', other: 'fai # mosse in una partita' }),
    levels: {},
  },
  blocks: {
    total: (n) => plural(n, { one: 'fai # punto in totale', other: 'fai # punti in totale' }),
    best: (n) => plural(n, { one: 'fai # punto in una partita', other: 'fai # punti in una partita' }),
    levels: { easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile` },
  },
  blockpuzzle: {
    total: (n) => plural(n, { one: 'fai # punto in totale', other: 'fai # punti in totale' }),
    best: (n) => plural(n, { one: 'fai # punto in una partita', other: 'fai # punti in una partita' }),
    levels: { 8: msg`8×8`, 9: msg`9×9`, 10: msg`10×10` },
  },
  mole: {
    total: (n) => plural(n, { one: 'fai # punto in totale', other: 'fai # punti in totale' }),
    best: (n) => plural(n, { one: 'fai # punto in una partita', other: 'fai # punti in una partita' }),
    levels: { lives: msg`Tre vite`, easy: msg`Facile`, medium: msg`Medio`, hard: msg`Difficile` },
  },
};

/** " (Difficile)" or " (Medio o superiore)": the level a mission asks for, if any. */
const levelSuffix = (gameId: SoloResultGameId, { level, minLevel }: { level?: string; minLevel?: string }) => {
  const exact = level ? SOLO_TEXTS[gameId].levels[level] : undefined;
  if (exact) return ` (${tr(exact)})`;
  const min = minLevel ? SOLO_TEXTS[gameId].levels[minLevel] : undefined;
  return min ? ` (${t`${ph({ level: tr(min) })} o superiore`})` : '';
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
    case 'fastWin': {
      const game = gameName(goal.gameId);
      const time = formatSeconds(goal.seconds);
      const noShort = !!GAME_PACE[goal.gameId as WinnableGameId]?.challengeRules;
      if (goal.count) {
        const wins = plural(goal.count, { one: 'vinci # partita', other: 'vinci # partite' });
        return noShort
          ? t`${game}: ${wins}, ognuna entro ${time} (non valgono le partite brevi)`
          : t`${game}: ${wins}, ognuna entro ${time}`;
      }
      return noShort
        ? t`${game}: vinci una partita entro ${time} (non valgono le partite brevi)`
        : t`${game}: vinci una partita entro ${time}`;
    }
    case 'challenges':
      return plural(goal.count, {
        one: 'Completa la seconda sfida a tempo di # gioco',
        other: 'Completa la seconda sfida a tempo di # giochi',
      });
    case 'masteries':
      return plural(goal.count, {
        one: 'Diventa maestro di # gioco (10 vittorie)',
        other: 'Diventa maestro di # giochi (10 vittorie ciascuno)',
      });
    case 'dailies':
      return plural(goal.count, { one: 'Completa # missione giornaliera', other: 'Completa # missioni giornaliere' });
    case 'soloGames':
      return goal.won
        ? t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'vinci # partita', other: 'vinci # partite' })}${ph({ level: levelSuffix(goal.gameId, goal) })}`
        : t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'gioca # partita', other: 'gioca # partite' })}${ph({ level: levelSuffix(goal.gameId, goal) })}`;
    case 'soloPlaytime':
      return t`${ph({ game: gameName(goal.gameId) })}: gioca per ${ph({ time: formatMinutes(goal.minutes) })}`;
    case 'soloScore':
      return `${gameName(goal.gameId)}: ${SOLO_TEXTS[goal.gameId].total(goal.count)}`;
    case 'soloBest':
      return `${gameName(goal.gameId)}: ${SOLO_TEXTS[goal.gameId].best(goal.count)}${levelSuffix(goal.gameId, goal)}`;
    case 'soloFast':
      return t`${ph({ game: gameName(goal.gameId) })}: vinci una partita entro ${ph({ time: formatSeconds(goal.seconds) })}${ph({ level: levelSuffix(goal.gameId, goal) })}`;
    case 'soloFewest':
      return t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'vinci una partita in # mossa o meno', other: 'vinci una partita in # mosse o meno' })}${ph({ level: levelSuffix(goal.gameId, goal) })}`;
  }
}
