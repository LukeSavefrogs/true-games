import { describe, expect, it } from 'vitest';
import { AVATARS, getMission } from './index';
import { GAME_PACE, MISSIONS, dailyMissions, evaluateMissions, type GameRecord } from './missions';
import { games } from './registry';

const DAY = '2026-12-13';
const game = (gameId: string, outcome: GameRecord['outcome'], seconds = 300, playedAt = `${DAY} 10:00:00`): GameRecord => ({
  gameId,
  outcome,
  seconds,
  playedAt,
});
const byId = (records: GameRecord[], pastDailies = 0) =>
  new Map(evaluateMissions(records, pastDailies, DAY).map((m) => [m.id.replace(`daily:${DAY}:`, 'daily:'), m]));

describe('catalogue', () => {
  it('has unique ids', () => {
    const ids = MISSIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('calibrates a timed challenge for every game, quicker than its usual length', () => {
    for (const id of Object.keys(games)) {
      const pace = GAME_PACE[id as keyof typeof games];
      expect(pace.fastSeconds).toBeLessThan(pace.typicalSeconds);
      expect(getMission(`fast-${id}`)?.goal).toEqual({ kind: 'fastWin', gameId: id, seconds: pace.fastSeconds });
    }
  });

  it('unlocks avatars only with existing missions', () => {
    const missionAvatars = AVATARS.flatMap((a) => (a.unlock.kind === 'mission' ? [a.unlock.missionId] : []));
    expect(missionAvatars.length).toBeGreaterThan(0);
    for (const id of missionAvatars) expect(getMission(id)).toBeDefined();
  });
});

describe('daily missions', () => {
  it('gives three missions, the same all day', () => {
    const today = dailyMissions(DAY);
    expect(today).toHaveLength(3);
    expect(dailyMissions(DAY)).toEqual(today);
    expect(today.every((m) => m.id.startsWith(`daily:${DAY}:`) && m.category === 'daily')).toBe(true);
  });

  it('changes from day to day', () => {
    const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
    const sets = new Set(days.map((d) => dailyMissions(d).map((m) => m.id.slice(17)).join()));
    expect(sets.size).toBeGreaterThan(5);
  });

  it('counts only the games of the day', () => {
    const records = [game('tris', 'win', 60, '2026-12-12 23:59:59'), game('tris', 'win', 60, `${DAY} 00:00:01`)];
    const daily = evaluateMissions(records, 0, DAY).filter((m) => m.category === 'daily');
    for (const m of daily) {
      if (m.goal.kind === 'games' || m.goal.kind === 'wins') expect(m.current).toBe(m.goal.gameId && m.goal.gameId !== 'tris' ? 0 : 1);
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
    expect(m.get('master-tris')).toMatchObject({ current: 0, done: false });
  });

  it('counts masteries and past daily missions', () => {
    const records = ['tris', 'scopa', 'ludo'].flatMap((g) => Array.from({ length: 10 }, () => game(g, 'win')));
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

  it('ignores old results without a duration', () => {
    expect(byId([game('tris', 'win', 0)]).get('fast-tris')?.done).toBe(false);
  });

  it('counts the challenges completed', () => {
    const quick = Object.keys(games).map((g) => game(g, 'win', 20));
    expect(byId(quick.slice(0, 2)).get('fast-3')).toMatchObject({ current: 2, done: false });
    expect(byId(quick.slice(0, 3)).get('fast-3')?.done).toBe(true);
    expect(byId(quick).get('fast-all')?.done).toBe(true);
  });
});
