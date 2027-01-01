import { describe, expect, it } from 'vitest';
import { AVATARS, getMission } from './index';
import {
  GAME_PACE,
  MISSIONS,
  MISSIONS_PER_GAME,
  countsForChallenge,
  ONLINE_ADDED_AT,
  SOLO_MISSIONS,
  dailyMissions,
  evaluateMissions,
  type GameRecord,
} from './missions';
import { ADDED_AT, games, hasWinner, NO_WINNER_GAMES, ONLINE_SINCE, SOLO_RESULT_GAMES, type GameId } from './registry';
import { SOLO_RULES, type SoloRecord } from './solo';

const DAY = '2026-12-13';
const game = (
  gameId: string,
  outcome: GameRecord['outcome'],
  seconds = 300,
  playedAt = `${DAY} 10:00:00`,
): GameRecord => ({
  gameId,
  outcome,
  seconds,
  playedAt,
});
const snake = (score: number, seconds = 120, level = 'classic'): SoloRecord => ({
  gameId: 'snake',
  level,
  won: false,
  score,
  seconds,
  playedAt: `${DAY} 10:00:00`,
});
const byId = (records: GameRecord[], pastDailies = 0, solo: SoloRecord[] = []) =>
  new Map(evaluateMissions(records, pastDailies, DAY, solo).map((m) => [m.id.replace(`daily:${DAY}:`, 'daily:'), m]));

describe('catalogue', () => {
  it('has unique ids', () => {
    const ids = MISSIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('calibrates a timed challenge for every game with a winner, quicker than its usual length', () => {
    for (const id of (Object.keys(games) as GameId[]).filter(hasWinner)) {
      const pace = GAME_PACE[id];
      expect(pace.fastSeconds).toBeLessThan(pace.typicalSeconds);
      expect(getMission(`fast-${id}`)?.goal).toEqual({ kind: 'fastWin', gameId: id, seconds: pace.fastSeconds });
    }
  });

  it('has as many achievements and timed challenges for every game (#230)', () => {
    const of = (category: string, id: GameId) =>
      MISSIONS.filter((m) => m.category === category && 'gameId' in m.goal && m.goal.gameId === id);
    for (const id of Object.keys(games) as GameId[]) {
      expect(of('achievement', id), id).toHaveLength(MISSIONS_PER_GAME);
      expect(of('challenge', id), id).toHaveLength(hasWinner(id) ? MISSIONS_PER_GAME : 0);
      for (const category of ['achievement', 'challenge']) {
        const rewards = of(category, id).map((m) => m.reward);
        expect(rewards).toEqual([...new Set(rewards)].sort((a, b) => a - b));
      }
    }
  });

  it('times every challenge for the standard length of its game (#164)', () => {
    for (const [id, pace] of Object.entries(GAME_PACE)) {
      const defs = games[id as GameId].options ?? [];
      for (const [option, values] of Object.entries(pace.challengeRules ?? {})) {
        const def = defs.find((o) => o.id === option);
        expect(def?.choices, `${id}.${option}`).toBeDefined();
        expect(values, `${id}.${option}`).toContain(def!.default);
        for (const v of values)
          expect(
            def!.choices!.map((c) => c.value),
            `${id}.${option}`,
          ).toContain(v);
      }
    }
  });

  it('asks nobody to win a game without a winner', () => {
    for (const id of NO_WINNER_GAMES) {
      expect(getMission(`fast-${id}`)).toBeUndefined();
      expect(getMission(`master-${id}`)).toBeUndefined();
    }
  });

  it('unlocks avatars only with existing missions', () => {
    const missionAvatars = AVATARS.flatMap((a) => (a.unlock.kind === 'mission' ? [a.unlock.missionId] : []));
    expect(missionAvatars.length).toBeGreaterThan(0);
    for (const id of missionAvatars) expect(getMission(id)).toBeDefined();
  });
});

describe('daily missions', () => {
  const ONLINE = Object.fromEntries(
    Object.keys(games).map((g) => [g, ONLINE_SINCE[g as GameId] ?? ADDED_AT[g as GameId]]),
  ) as Record<GameId, string>;

  it('counts a game first played alone as added online when its online mode came', () => {
    expect(ONLINE_ADDED_AT.sudoku).toBe(ONLINE_SINCE.sudoku);
    expect(Date.parse(ONLINE_SINCE.sudoku!)).toBeGreaterThan(Date.parse(ADDED_AT.sudoku));
    expect(ONLINE_ADDED_AT.tictactoe).toBe(ADDED_AT.tictactoe);
  });

  it('finds a daily mission from its id', () => {
    for (const m of dailyMissions(DAY)) expect(getMission(m.id)).toEqual(m);
    for (const g of Object.keys(games)) {
      expect(getMission(`daily:${DAY}:play-${g}`)?.goal).toEqual({ kind: 'games', count: 1, gameId: g });
    }
    expect(getMission(`daily:${DAY}:gone`)).toBeUndefined();
  });

  it('gives three missions, the same all day', () => {
    const today = dailyMissions(DAY);
    expect(today).toHaveLength(3);
    expect(dailyMissions(DAY)).toEqual(today);
    expect(today.every((m) => m.id.startsWith(`daily:${DAY}:`) && m.category === 'daily')).toBe(true);
  });

  it("keeps a day's missions when a game is added (#124)", () => {
    const days = Array.from({ length: 30 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`);
    const later = {
      ...ONLINE,
      newgame: '2027-01-30T23:30:00+01:00',
      other: '2027-01-30T08:00:00+01:00',
    } as typeof ONLINE;
    for (const day of days) expect(dailyMissions(day, later)).toEqual(dailyMissions(day, ONLINE));
    // On a single day the pick can be the same by chance.
    const after = Array.from({ length: 9 }, (_, i) => `2027-02-0${i + 1}`);
    expect(after.map((day) => dailyMissions(day, later))).not.toEqual(after.map((day) => dailyMissions(day, ONLINE)));
  });

  it('passes when the games went live to the daily missions', () => {
    // No game live yet: the third slot can only ask for variety.
    for (let d = 1; d <= 20; d++) {
      const day = `2027-02-${String(d).padStart(2, '0')}`;
      const third = evaluateMissions([], 0, day, [], {}).filter((m) => m.category === 'daily')[2];
      expect(third.id).toMatch(/:variety-\d$/);
    }
  });

  it('asks for a game only from the day after its release', () => {
    const third = (day: string) =>
      dailyMissions(day, { tictactoe: '2027-01-01T10:00:00+01:00', ludo: '2027-01-05T00:30:00+01:00' })[2].id;
    // 00:30 in Rome is still 4 January in UTC: ludo joins on the 5th.
    const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2027, 0, 2 + i)).toISOString().slice(0, 10));
    for (const day of days.filter((d) => d < '2027-01-05')) expect(third(day)).not.toMatch(/play-ludo$/);
    expect(days.some((d) => third(d).endsWith('play-ludo'))).toBe(true);
    // Released at 23:30 UTC, it may go live after midnight: it waits a day more.
    const late = (day: string) =>
      dailyMissions(day, { tictactoe: '2027-01-01T10:00:00+01:00', ludo: '2027-01-04T23:30:00Z' })[2].id;
    for (const day of days.filter((d) => d < '2027-01-06')) expect(late(day)).not.toMatch(/play-ludo$/);
    // A game released later on the day of the fix doesn't change that day either.
    const fixDay = { ...ONLINE, newgame: '2026-12-14T23:30:00+01:00' } as typeof ONLINE;
    expect(dailyMissions('2026-12-14', fixDay)).toEqual(dailyMissions('2026-12-14', ONLINE));
    for (const at of Object.values(ADDED_AT)) expect(Number.isNaN(Date.parse(at))).toBe(false);
  });

  it('keeps the missions already handed out', () => {
    // Fails if a game is added with a past date.
    const ids = (day: string) => dailyMissions(day).map((m) => m.id.slice(17));
    expect(ids('2026-12-14')).toEqual(['time-15', 'win-3', 'play-airhockey']);
  });

  it('changes from day to day', () => {
    const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
    const sets = new Set(
      days.map((d) =>
        dailyMissions(d)
          .map((m) => m.id.slice(17))
          .join(),
      ),
    );
    expect(sets.size).toBeGreaterThan(5);
  });

  it('counts only the games of the day', () => {
    const records = [
      game('tictactoe', 'win', 60, '2026-12-12 23:59:59'),
      game('tictactoe', 'win', 60, `${DAY} 00:00:01`),
    ];
    const daily = evaluateMissions(records, 0, DAY).filter((m) => m.category === 'daily');
    for (const m of daily) {
      if (m.goal.kind === 'games' || m.goal.kind === 'wins')
        expect(m.current).toBe(m.goal.gameId && m.goal.gameId !== 'tictactoe' ? 0 : 1);
      if (m.goal.kind === 'variety') expect(m.current).toBe(1);
      if (m.goal.kind === 'playtime') expect(m.current).toBe(1);
    }
  });
});

describe('achievements', () => {
  it('tracks wins up to the target', () => {
    const records = Array.from({ length: 25 }, () => game('scopa', 'win'));
    const m = byId(records);
    expect(m.get('wins-20')).toMatchObject({ current: 20, target: 20, done: true });
    expect(m.get('wins-30')).toMatchObject({ current: 25, target: 30, done: false });
    expect(m.get('master-scopa')?.done).toBe(true);
    expect(m.get('master-tictactoe')).toMatchObject({ current: 0, done: false });
  });

  it('counts masteries and past daily missions', () => {
    const records = ['tictactoe', 'scopa', 'ludo'].flatMap((g) => Array.from({ length: 10 }, () => game(g, 'win')));
    expect(byId(records).get('masters-3')?.done).toBe(true);
    expect(byId([], 29).get('dailies-30')).toMatchObject({ current: 29, done: false });
    expect(byId([], 30).get('dailies-30')?.done).toBe(true);
  });
});

describe('timed challenges', () => {
  it('needs a win within the time limit of the game', () => {
    const limit = GAME_PACE.briscola.fastSeconds;
    expect(byId([game('briscola', 'win', limit + 1)]).get('fast-briscola')?.done).toBe(false);
    expect(byId([game('briscola', 'loss', 30)]).get('fast-briscola')?.done).toBe(false);
    expect(byId([game('briscola', 'win', limit)]).get('fast-briscola')?.done).toBe(true);
  });

  it("doesn't count short variants (#164)", () => {
    const fast = GAME_PACE.scopa.fastSeconds - 60;
    const scopa = (mode: string) => ({ ...game('scopa', 'win', fast), options: { mode, napola: false } });
    expect(byId([scopa('single')]).get('fast-scopa')?.done).toBe(false);
    expect(byId([scopa('best3')]).get('fast-scopa')?.done).toBe(false);
    expect(byId([scopa('target')]).get('fast-scopa')?.done).toBe(true);
    const domino = (length: string) => ({ ...game('domino', 'win', 60), options: { length } });
    expect(byId([domino('single')]).get('fast-domino')?.done).toBe(false);
    expect(byId([domino('100')]).get('fast-domino')?.done).toBe(true);
  });

  it('counts games saved without their rules, and games with no length rules', () => {
    expect(byId([{ ...game('scopa', 'win', 60), options: null }]).get('fast-scopa')?.done).toBe(true);
    expect(countsForChallenge('tictactoe', {})).toBe(true);
    expect(countsForChallenge('briscola', { match: 'best3' })).toBe(true);
  });

  it('ignores old results without a duration', () => {
    expect(byId([game('tictactoe', 'win', 0)]).get('fast-tictactoe')?.done).toBe(false);
  });

  it('has an easier challenge and one asking for five quick wins', () => {
    const { typicalSeconds, fastSeconds } = GAME_PACE.briscola;
    const usual = byId([game('briscola', 'win', typicalSeconds)]);
    expect(usual.get('quick-briscola')?.done).toBe(true);
    expect(usual.get('fast-briscola')?.done).toBe(false);
    expect(usual.get('fast-3')?.current).toBe(0);
    const quick = Array.from({ length: 5 }, () => game('briscola', 'win', fastSeconds));
    expect(byId(quick.slice(1)).get('fast-5-briscola')).toMatchObject({ current: 4, target: 5, done: false });
    expect(byId(quick).get('fast-5-briscola')?.done).toBe(true);
    // Only the main challenge of each game counts.
    expect(byId(quick).get('fast-3')?.current).toBe(1);
  });

  it('counts the challenges completed', () => {
    const quick = (Object.keys(games) as GameId[]).filter(hasWinner).map((g) => game(g, 'win', 20));
    expect(byId(quick.slice(0, 2)).get('fast-3')).toMatchObject({ current: 2, done: false });
    expect(byId(quick.slice(0, 3)).get('fast-3')?.done).toBe(true);
    expect(byId(quick).get('fast-all')?.done).toBe(true);
  });
});

describe('single-player missions', () => {
  it('has goals for every single-player game', () => {
    for (const id of SOLO_RESULT_GAMES) {
      expect(SOLO_MISSIONS[id].length).toBeGreaterThan(0);
      for (const m of SOLO_MISSIONS[id]) expect(getMission(`solo-${id}-${m.id}`)?.category).toBe('solo');
    }
  });

  it('sums score and play time across games', () => {
    const m = byId([], 0, [snake(60, 20 * 60), snake(50, 15 * 60)]);
    expect(m.get('solo-snake-fruits-100')).toMatchObject({ current: 100, done: true });
    expect(m.get('solo-snake-fruits-500')).toMatchObject({ current: 110, done: false });
    expect(m.get('solo-snake-time-30')).toMatchObject({ current: 30, done: true });
    expect(m.get('solo-snake-games-10')).toMatchObject({ current: 2, done: false });
  });

  it('takes the best single game, at the level asked', () => {
    const m = byId([], 0, [snake(45, 300, 'classic'), snake(29, 300, 'hard')]);
    expect(m.get('solo-snake-best-20')?.done).toBe(true);
    expect(m.get('solo-snake-best-50')).toMatchObject({ current: 45, done: false });
    expect(m.get('solo-snake-hard-30')).toMatchObject({ current: 29, done: false });
    expect(byId([], 0, [snake(30, 300, 'hard')]).get('solo-snake-hard-30')?.done).toBe(true);
  });

  it('counts solved Sudoku and fast solves at their level', () => {
    const sudoku = (won: boolean, seconds: number, level: string): SoloRecord => ({
      gameId: 'sudoku',
      level,
      won,
      score: 45,
      seconds,
      playedAt: `${DAY} 10:00:00`,
    });
    const m = byId([], 0, [
      sudoku(true, 7 * 60, 'easy'),
      sudoku(false, 5 * 60, 'master'),
      sudoku(true, 25 * 60, 'hard'),
    ]);
    expect(m.get('solo-sudoku-games-10')).toMatchObject({ current: 3 });
    expect(m.get('solo-sudoku-solved-10')).toMatchObject({ current: 2 });
    expect(m.get('solo-sudoku-fast-easy')?.done).toBe(true);
    // Too slow for hard; a lost master game doesn't count.
    expect(m.get('solo-sudoku-fast-hard')?.done).toBe(false);
    expect(m.get('solo-sudoku-fast-master')?.done).toBe(false);
    expect(m.get('solo-sudoku-cells-500')).toMatchObject({ current: 135 });
  });

  it('counts Gioco del 15 solves in few moves', () => {
    const fifteen = (won: boolean, moves: number, seconds: number): SoloRecord => ({
      gameId: 'fifteen',
      level: null,
      won,
      score: moves,
      seconds,
      playedAt: `${DAY} 10:00:00`,
    });
    const m = byId([], 0, [fifteen(true, 140, 150), fifteen(false, 40, 30), fifteen(true, 300, 100)]);
    expect(m.get('solo-fifteen-won-5')).toMatchObject({ current: 2 });
    expect(m.get('solo-fifteen-moves-150')?.done).toBe(true);
    // The short game wasn't solved.
    expect(m.get('solo-fifteen-moves-80')?.done).toBe(false);
    expect(m.get('solo-fifteen-fast-120')?.done).toBe(true);
    expect(m.get('solo-fifteen-fast-60')?.done).toBe(false);
    expect(byId([], 0, [fifteen(true, 80, 90)]).get('solo-fifteen-moves-80')?.done).toBe(true);
  });

  it('counts Solitario games alone, by cards drawn at a time', () => {
    const sol = (won: boolean, seconds: number, level: string): SoloRecord => ({
      gameId: 'solitaire',
      level,
      won,
      score: won ? 52 : 30,
      seconds,
      playedAt: `${DAY} 10:00:00`,
    });
    const m = byId([], 0, [sol(true, 4 * 60, '1'), sol(true, 7 * 60, '3'), sol(false, 10 * 60, '3')]);
    expect(m.get('solo-solitaire-games-10')).toMatchObject({ current: 3 });
    expect(m.get('solo-solitaire-won-5')).toMatchObject({ current: 2 });
    expect(m.get('solo-solitaire-won3-5')).toMatchObject({ current: 1 });
    expect(m.get('solo-solitaire-cards-500')).toMatchObject({ current: 134 });
    expect(m.get('solo-solitaire-fast-1')?.done).toBe(true);
    expect(m.get('solo-solitaire-fast-3')?.done).toBe(false);
    // Online Solitaire missions see nothing of it.
    for (const [id, mission] of m) if (!id.startsWith('solo-')) expect(mission.current).toBe(0);
  });

  it('counts games at the level asked or harder', () => {
    const sudoku = (level: string, won = true): SoloRecord => ({
      gameId: 'sudoku',
      level,
      won,
      score: 45,
      seconds: 15 * 60,
      playedAt: `${DAY} 10:00:00`,
    });
    const m = byId([], 0, [
      sudoku('easy'),
      sudoku('medium'),
      sudoku('hard'),
      sudoku('master'),
      sudoku('master', false),
    ]);
    expect(m.get('solo-sudoku-solved-10')).toMatchObject({ current: 4 });
    expect(m.get('solo-sudoku-solved-medium-10')).toMatchObject({ current: 3 });
    expect(m.get('solo-sudoku-solved-hard-10')).toMatchObject({ current: 2 });
    expect(m.get('solo-sudoku-solved-master-5')).toMatchObject({ current: 1 });

    // Snake's classic speed is a mode apart: it never counts as hard enough.
    const s = byId([], 0, [
      snake(55, 300, 'classic'),
      snake(40, 300, 'easy'),
      snake(45, 300, 'medium'),
      snake(52, 300, 'hard'),
    ]);
    expect(s.get('solo-snake-medium-games-20')).toMatchObject({ current: 2 });
    expect(s.get('solo-snake-medium-best-50')).toMatchObject({ current: 50, done: true });
    expect(byId([], 0, [snake(55, 300, 'classic')]).get('solo-snake-medium-best-50')?.current).toBe(0);
  });

  it('pays more for the same goal at a harder level', () => {
    type Loose = { kind: string; count?: number; won?: boolean; seconds?: number; level?: string; minLevel?: string };
    for (const id of SOLO_RESULT_GAMES) {
      const list = SOLO_MISSIONS[id].map((m) => ({ ...m, goal: m.goal as Loose }));
      for (const m of list) {
        const at = m.goal.level ?? m.goal.minLevel;
        if (at === undefined) continue;
        expect(SOLO_RULES[id].levels).toContain(at);
        if (m.goal.minLevel) expect(SOLO_RULES[id].difficulty).toContain(m.goal.minLevel);
        // The same goal at any level, asking as much or less, pays less.
        const easier = list.filter(
          (o) =>
            o.goal.level === undefined &&
            o.goal.minLevel === undefined &&
            o.goal.kind === m.goal.kind &&
            o.goal.won === m.goal.won &&
            (o.goal.count ?? 0) <= (m.goal.count ?? 0) &&
            (o.goal.seconds ?? 0) >= (m.goal.seconds ?? 0),
        );
        for (const o of easier) expect(m.reward, `${id}: ${m.id} vs ${o.id}`).toBeGreaterThan(o.reward);
      }
    }
  });

  it("doesn't mix with online games", () => {
    const m = byId(
      [],
      0,
      Array.from({ length: 60 }, () => snake(40, 600)),
    );
    expect(m.get('games-50')?.current).toBe(0);
    expect(m.get('time-10h')?.current).toBe(0);
    for (const [id, mission] of m) if (id.startsWith('daily:')) expect(mission.current).toBe(0);
  });
});
