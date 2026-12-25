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
  const secs = plural(s, { one: '# second', other: '# seconds' });
  return m === 0 ? secs : t`${ph({ minutes: formatMinutes(m) })} and ${ph({ seconds: secs })}`;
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
    total: (n) => plural(n, { one: 'eat # fruit in total', other: 'eat # fruits in total' }),
    best: (n) => plural(n, { one: 'eat # fruit in one game', other: 'eat # fruits in one game' }),
    levels: { classic: msg`Classic`, easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
  },
  sudoku: {
    total: (n) => plural(n, { one: 'find # number in total', other: 'find # numbers in total' }),
    best: (n) => plural(n, { one: 'find # number in one game', other: 'find # numbers in one game' }),
    levels: { easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard`, master: msg`Master` },
  },
  solitaire: {
    total: (n) =>
      plural(n, { one: 'put # card on the foundations in total', other: 'put # cards on the foundations in total' }),
    best: (n) =>
      plural(n, {
        one: 'put # card on the foundations in one game',
        other: 'put # cards on the foundations in one game',
      }),
    levels: { 1: msg`drawing 1 card`, 3: msg`drawing 3 cards` },
  },
  // The score of a game is its biggest tile.
  '2048': {
    total: (n) => t`add up ${ph({ n })} with the biggest tile of each game`,
    best: (n) => t`make the ${ph({ n })} tile`,
    levels: {},
  },
  // The score of a game is its moves.
  fifteen: {
    total: (n) => plural(n, { one: 'make # move in total', other: 'make # moves in total' }),
    best: (n) => plural(n, { one: 'make # move in one game', other: 'make # moves in one game' }),
    levels: {},
  },
  blocks: {
    total: (n) => plural(n, { one: 'score # point in total', other: 'score # points in total' }),
    best: (n) => plural(n, { one: 'score # point in one game', other: 'score # points in one game' }),
    levels: { easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
  },
  blockpuzzle: {
    total: (n) => plural(n, { one: 'score # point in total', other: 'score # points in total' }),
    best: (n) => plural(n, { one: 'score # point in one game', other: 'score # points in one game' }),
    levels: { 8: msg`8×8`, 9: msg`9×9`, 10: msg`10×10` },
  },
  brickbreaker: {
    total: (n) => plural(n, { one: 'score # point in total', other: 'score # points in total' }),
    best: (n) => plural(n, { one: 'score # point in one game', other: 'score # points in one game' }),
    levels: { easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
  },
  mole: {
    total: (n) => plural(n, { one: 'score # point in total', other: 'score # points in total' }),
    best: (n) => plural(n, { one: 'score # point in one game', other: 'score # points in one game' }),
    levels: { lives: msg`Three lives`, easy: msg`Easy`, medium: msg`Medium`, hard: msg`Hard` },
  },
};

/** " (Hard)" or " (Medium or harder)": the level a mission asks for, if any. */
const levelSuffix = (gameId: SoloResultGameId, { level, minLevel }: { level?: string; minLevel?: string }) => {
  const exact = level ? SOLO_TEXTS[gameId].levels[level] : undefined;
  if (exact) return ` (${tr(exact)})`;
  const min = minLevel ? SOLO_TEXTS[gameId].levels[minLevel] : undefined;
  return min ? ` (${t`${ph({ level: tr(min) })} or harder`})` : '';
};

/** What a mission asks, for players. */
export function missionText(goal: Goal): string {
  switch (goal.kind) {
    case 'games':
      return goal.gameId
        ? t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'play # game', other: 'play # games' })}`
        : plural(goal.count, { one: 'Play # online game', other: 'Play # online games' });
    case 'wins':
      return goal.gameId
        ? t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'win # game', other: 'win # games' })}`
        : plural(goal.count, { one: 'Win # online game', other: 'Win # online games' });
    case 'playtime':
      return t`Play online for ${ph({ time: formatMinutes(goal.minutes) })}`;
    case 'variety':
      return plural(goal.count, { one: 'Play # game', other: 'Play # different games' });
    case 'fastWin': {
      const game = gameName(goal.gameId);
      const time = formatSeconds(goal.seconds);
      const noShort = !!GAME_PACE[goal.gameId as WinnableGameId]?.challengeRules;
      if (goal.count) {
        const wins = plural(goal.count, { one: 'win # game', other: 'win # games' });
        return noShort
          ? t`${game}: ${wins}, each within ${time} (short games don't count)`
          : t`${game}: ${wins}, each within ${time}`;
      }
      return noShort
        ? t`${game}: win a game within ${time} (short games don't count)`
        : t`${game}: win a game within ${time}`;
    }
    case 'challenges':
      return plural(goal.count, {
        one: 'Complete the second timed challenge of # game',
        other: 'Complete the second timed challenge of # games',
      });
    case 'masteries':
      return plural(goal.count, { one: 'Master # game (10 wins)', other: 'Master # games (10 wins each)' });
    case 'dailies':
      return plural(goal.count, { one: 'Complete # daily mission', other: 'Complete # daily missions' });
    case 'soloGames':
      return goal.won
        ? t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'win # game', other: 'win # games' })}${ph({ level: levelSuffix(goal.gameId, goal) })}`
        : t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'play # game', other: 'play # games' })}${ph({ level: levelSuffix(goal.gameId, goal) })}`;
    case 'soloPlaytime':
      return t`${ph({ game: gameName(goal.gameId) })}: play for ${ph({ time: formatMinutes(goal.minutes) })}`;
    case 'soloScore':
      return `${gameName(goal.gameId)}: ${SOLO_TEXTS[goal.gameId].total(goal.count)}`;
    case 'soloBest':
      return `${gameName(goal.gameId)}: ${SOLO_TEXTS[goal.gameId].best(goal.count)}${levelSuffix(goal.gameId, goal)}`;
    case 'soloCleared':
      return t`${ph({ game: gameName(goal.gameId) })}: clear level ${ph({ number: goal.count })}${ph({ level: levelSuffix(goal.gameId, goal) })}`;
    case 'soloFast':
      return t`${ph({ game: gameName(goal.gameId) })}: win a game within ${ph({ time: formatSeconds(goal.seconds) })}${ph({ level: levelSuffix(goal.gameId, goal) })}`;
    case 'soloFewest':
      return t`${ph({ game: gameName(goal.gameId) })}: ${plural(goal.count, { one: 'win a game in # move or fewer', other: 'win a game in # moves or fewer' })}${ph({ level: levelSuffix(goal.gameId, goal) })}`;
  }
}
