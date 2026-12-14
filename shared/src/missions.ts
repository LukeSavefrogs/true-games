import type { Outcome } from './points';
import { games, type GameId } from './registry';

/*
 * Missions: quick daily goals that rotate every day (UTC) and long-term
 * achievements and timed challenges. All of them are computed from the
 * player's online games, so client and server agree; the server records
 * each completion once (with its bonus points) when the player finishes a
 * game or opens the profile. Ids are stored in the database: never rename
 * or reuse one.
 */

/** An online game of the player, as saved by the server. */
export interface GameRecord {
  gameId: string;
  outcome: Outcome;
  /** Active play time (see GameClock on the server). */
  seconds: number;
  /** UTC, `YYYY-MM-DD HH:MM:SS`. */
  playedAt: string;
}

export type Goal =
  /** Play `count` games (of one game, if given). */
  | { kind: 'games'; count: number; gameId?: GameId }
  /** Win `count` games (of one game, if given). */
  | { kind: 'wins'; count: number; gameId?: GameId }
  | { kind: 'playtime'; minutes: number }
  /** Play `count` different games. */
  | { kind: 'variety'; count: number }
  /** Win a game of `gameId` within `seconds` of active play. */
  | { kind: 'fastWin'; gameId: GameId; seconds: number }
  /** Complete `count` timed challenges. */
  | { kind: 'challenges'; count: number }
  /** Become a master (MASTER_WINS wins) of `count` games. */
  | { kind: 'masteries'; count: number }
  /** Complete `count` daily missions. */
  | { kind: 'dailies'; count: number };

export type MissionCategory = 'daily' | 'achievement' | 'challenge';

export interface MissionDef {
  id: string;
  category: MissionCategory;
  goal: Goal;
  /** Bonus points, added to the player's total (and level). */
  reward: number;
}

export interface MissionStatus extends MissionDef {
  current: number;
  target: number;
  done: boolean;
}

/**
 * How long a 2-player game usually lasts (active time) and the time limit of
 * its timed challenge: about 60% of the usual duration, so it takes a clean,
 * quick win. Every registered game needs a line here.
 */
export const GAME_PACE: Record<GameId, { typicalSeconds: number; fastSeconds: number }> = {
  tris: { typicalSeconds: 60, fastSeconds: 30 },
  rps: { typicalSeconds: 60, fastSeconds: 35 },
  airhockey: { typicalSeconds: 4 * 60, fastSeconds: 150 },
  hangman: { typicalSeconds: 3 * 60, fastSeconds: 90 },
  kaboo: { typicalSeconds: 5 * 60, fastSeconds: 3 * 60 },
  forza4: { typicalSeconds: 4 * 60, fastSeconds: 2 * 60 },
  battleship: { typicalSeconds: 8 * 60, fastSeconds: 5 * 60 },
  memory: { typicalSeconds: 4 * 60, fastSeconds: 2 * 60 },
  briscola: { typicalSeconds: 7 * 60, fastSeconds: 4 * 60 },
  rubamazzo: { typicalSeconds: 6 * 60, fastSeconds: 4 * 60 },
  scartino: { typicalSeconds: 6 * 60, fastSeconds: 3 * 60 },
  scopa: { typicalSeconds: 18 * 60, fastSeconds: 11 * 60 },
  ludo: { typicalSeconds: 20 * 60, fastSeconds: 12 * 60 },
};

/** Wins in one game to become its master. */
export const MASTER_WINS = 10;

const GAME_IDS = Object.keys(games) as GameId[];

const mission = (id: string, category: MissionCategory, goal: Goal, reward: number): MissionDef => ({
  id,
  category,
  goal,
  reward,
});

/** Long-term goals, always visible in the profile. */
export const MISSIONS: readonly MissionDef[] = [
  mission('wins-20', 'achievement', { kind: 'wins', count: 20 }, 40),
  mission('wins-30', 'achievement', { kind: 'wins', count: 30 }, 60),
  mission('wins-50', 'achievement', { kind: 'wins', count: 50 }, 100),
  mission('wins-100', 'achievement', { kind: 'wins', count: 100 }, 200),
  mission('games-50', 'achievement', { kind: 'games', count: 50 }, 50),
  mission('games-200', 'achievement', { kind: 'games', count: 200 }, 150),
  mission('time-10h', 'achievement', { kind: 'playtime', minutes: 10 * 60 }, 100),
  mission('dailies-7', 'achievement', { kind: 'dailies', count: 7 }, 30),
  mission('dailies-30', 'achievement', { kind: 'dailies', count: 30 }, 100),
  ...GAME_IDS.map((g) => mission(`master-${g}`, 'achievement', { kind: 'wins', count: MASTER_WINS, gameId: g }, 50)),
  mission('masters-3', 'achievement', { kind: 'masteries', count: 3 }, 100),
  ...GAME_IDS.map((g) => mission(`fast-${g}`, 'challenge', { kind: 'fastWin', gameId: g, seconds: GAME_PACE[g].fastSeconds }, 40)),
  mission('fast-3', 'challenge', { kind: 'challenges', count: 3 }, 80),
  mission('fast-all', 'challenge', { kind: 'challenges', count: GAME_IDS.length }, 200),
];

export const getMission = (id: string) => MISSIONS.find((m) => m.id === id);

/*
 * Daily missions: one from each slot, picked by the date, so everyone gets
 * the same three and they change at midnight UTC.
 */
const DAILY_SLOTS: readonly (readonly Omit<MissionDef, 'category'>[])[] = [
  [
    { id: 'play-3', goal: { kind: 'games', count: 3 }, reward: 10 },
    { id: 'play-5', goal: { kind: 'games', count: 5 }, reward: 20 },
    { id: 'time-15', goal: { kind: 'playtime', minutes: 15 }, reward: 15 },
    { id: 'time-30', goal: { kind: 'playtime', minutes: 30 }, reward: 25 },
  ],
  [
    { id: 'win-1', goal: { kind: 'wins', count: 1 }, reward: 10 },
    { id: 'win-2', goal: { kind: 'wins', count: 2 }, reward: 20 },
    { id: 'win-3', goal: { kind: 'wins', count: 3 }, reward: 30 },
  ],
  [
    { id: 'variety-2', goal: { kind: 'variety', count: 2 }, reward: 10 },
    { id: 'variety-3', goal: { kind: 'variety', count: 3 }, reward: 20 },
    ...GAME_IDS.map((g) => ({ id: `play-${g}`, goal: { kind: 'games', count: 1, gameId: g } as Goal, reward: 10 })),
  ],
];

/** FNV-1a: a small, stable hash to pick the daily missions. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** UTC day of a date, `YYYY-MM-DD`. */
export const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/** The three daily missions of a UTC day (`YYYY-MM-DD`). */
export function dailyMissions(day: string): MissionDef[] {
  return DAILY_SLOTS.map((slot, i) => {
    const m = slot[hash(`${day}#${i}`) % slot.length];
    return { ...m, id: `daily:${day}:${m.id}`, category: 'daily' };
  });
}

export const isDailyId = (id: string) => id.startsWith('daily:');

function measure(goal: Goal, records: readonly GameRecord[], done: { challenges: number; masteries: number; dailies: number }) {
  const of = (gameId?: string) => (gameId ? records.filter((r) => r.gameId === gameId) : records);
  switch (goal.kind) {
    case 'games':
      return of(goal.gameId).length;
    case 'wins':
      return of(goal.gameId).filter((r) => r.outcome === 'win').length;
    case 'playtime':
      return Math.floor(records.reduce((s, r) => s + r.seconds, 0) / 60);
    case 'variety':
      return new Set(records.map((r) => r.gameId)).size;
    case 'fastWin':
      // Old results have no duration (0): they don't count.
      return of(goal.gameId).some((r) => r.outcome === 'win' && r.seconds > 0 && r.seconds <= goal.seconds) ? 1 : 0;
    case 'challenges':
      return done.challenges;
    case 'masteries':
      return done.masteries;
    case 'dailies':
      return done.dailies;
  }
}

function target(goal: Goal) {
  switch (goal.kind) {
    case 'playtime':
      return goal.minutes;
    case 'fastWin':
      return 1;
    default:
      return goal.count;
  }
}

function status(m: MissionDef, records: readonly GameRecord[], done: Parameters<typeof measure>[2]): MissionStatus {
  const t = target(m.goal);
  const current = Math.min(measure(m.goal, records, done), t);
  return { ...m, current, target: t, done: current >= t };
}

/**
 * Progress of today's daily missions and of all the long-term ones.
 * `pastDailies` is how many daily missions the player completed before
 * `today` (the server keeps them: old days aren't evaluated again).
 */
export function evaluateMissions(records: readonly GameRecord[], pastDailies: number, today: string): MissionStatus[] {
  const ofToday = records.filter((r) => r.playedAt.startsWith(today));
  const daily = dailyMissions(today).map((m) => status(m, ofToday, { challenges: 0, masteries: 0, dailies: 0 }));

  // Missions counting other missions come last, once those are known.
  const isMeta = (m: MissionDef) => m.goal.kind === 'challenges' || m.goal.kind === 'masteries' || m.goal.kind === 'dailies';
  const base = MISSIONS.filter((m) => !isMeta(m)).map((m) => status(m, records, { challenges: 0, masteries: 0, dailies: 0 }));
  const done = {
    challenges: base.filter((m) => m.done && m.goal.kind === 'fastWin').length,
    masteries: base.filter((m) => m.done && m.id.startsWith('master-')).length,
    dailies: pastDailies + daily.filter((m) => m.done).length,
  };
  const meta = new Map(MISSIONS.filter(isMeta).map((m) => [m.id, status(m, records, done)]));
  const byId = new Map(base.map((m) => [m.id, m]));
  return [...daily, ...MISSIONS.map((m) => byId.get(m.id) ?? meta.get(m.id)!)];
}

