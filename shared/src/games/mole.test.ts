import { describe, expect, it } from 'vitest';
import { seededRng } from '../random';
import {
  MOLE_GAME_MS,
  MOLE_HOLES,
  MOLE_LEVELS,
  MOLE_LIVES,
  MOLE_MAX_POINTS_PER_SECOND,
  moleAdvance,
  moleCombo,
  molePace,
  moleStart,
  moleWhack,
  mole,
  MOLE_DUEL_COUNTDOWN_MS,
  MOLE_MIN_REACTION_MS,
  MOLE_MIN_TAP_GAP_MS,
  moleAdvanceShared,
  moleDuelAdvance,
  moleDuelApply,
  moleDuelSetup,
  moleDuelView,
  type MoleCritter,
  type MoleDuelState,
  type MoleKind,
  type MoleState,
} from './mole';

const critter = (kind: MoleKind, downAt = 1000): MoleCritter => ({ kind, upAt: 0, downAt, hits: 0, dizzy: false });

/** A game with `kind` out in hole 4. */
function withOne(kind: MoleKind, level: MoleState['level'] = 'medium'): MoleState {
  const s = moleStart(level);
  s.holes[4] = critter(kind);
  return s;
}

/** Plays a whole game: every `tapEvery` ms taps the first creature out (or a bunny, if `badTaps`). */
function play(level: MoleState['level'], seed: number, tapEvery = 120) {
  const rng = seededRng(seed);
  let s = moleStart(level);
  let t = 0;
  while (!s.over && t < 20 * 60_000) {
    s = moleAdvance(s, 16, rng).state;
    t += 16;
    if (t % tapEvery < 16) {
      const hole = s.holes.findIndex((c) => c && !c.dizzy && c.kind !== 'bunny');
      if (hole >= 0) s = moleWhack(s, hole).state;
    }
  }
  return s;
}

describe('Acchiappa la talpa', () => {
  it('scores moles, golden ones and helmets (after two hits)', () => {
    expect(moleWhack(withOne('mole'), 4).event).toEqual({ type: 'hit', hole: 4, kind: 'mole', points: 1 });
    expect(moleWhack(withOne('gold'), 4).event).toMatchObject({ points: 3 });
    const bonk = moleWhack(withOne('helmet'), 4);
    expect(bonk.event).toEqual({ type: 'bonk', hole: 4 });
    expect(bonk.state.score).toBe(0);
    expect(moleWhack(bonk.state, 4).event).toMatchObject({ type: 'hit', points: 2 });
  });

  it('grows the combo every 5 hits in a row, up to ×4, and a miss resets it', () => {
    expect([0, 4, 5, 10, 15, 40].map(moleCombo)).toEqual([1, 1, 2, 3, 4, 4]);
    const s = { ...withOne('mole'), streak: 7 };
    expect(moleWhack(s, 4).event).toMatchObject({ points: 2 });
    expect(moleWhack(s, 0).state.streak).toBe(0);
  });

  it('a dizzy creature ignores more taps', () => {
    const hit = moleWhack(withOne('mole'), 4).state;
    expect(moleWhack(hit, 4)).toEqual({ state: hit, event: null });
  });

  it('a bunny costs points in a timed game (never below 0) and a life in "three lives"', () => {
    const timed = { ...withOne('bunny'), score: 5, streak: 6 };
    const r = moleWhack(timed, 4);
    expect(r.state).toMatchObject({ score: 3, streak: 0 });
    expect(moleWhack(withOne('bunny'), 4).state.score).toBe(0);
    const lives = moleWhack(withOne('bunny', 'lives'), 4).state;
    expect(lives.lives).toBe(MOLE_LIVES - 1);
  });

  it('a mole getting away costs a life in "three lives", a golden one or a bunny does not', () => {
    for (const [kind, lost] of [
      ['mole', 1],
      ['helmet', 1],
      ['gold', 0],
      ['bunny', 0],
    ] as const) {
      const s = moleAdvance(withOne(kind, 'lives'), 1000).state;
      expect(s.holes[4]).toBeNull();
      expect(s.lives).toBe(MOLE_LIVES - lost);
    }
    const timed = moleAdvance({ ...withOne('mole'), streak: 3 }, 1000);
    expect(timed.state.streak).toBe(0);
    expect(timed.events).toEqual([{ type: 'escape', hole: 4, kind: 'mole', lifeLost: false }]);
  });

  it('ends a timed game after a minute, and "three lives" with the last life', () => {
    const s = play('medium', 1);
    expect(s.over).toBe(true);
    expect(s.ms).toBeGreaterThanOrEqual(MOLE_GAME_MS);
    expect(s.ms).toBeLessThan(MOLE_GAME_MS + 20);
    const lives = play('lives', 2, 900);
    expect(lives).toMatchObject({ over: true, lives: 0 });
  });

  it('never puts more creatures out than the pace allows, nor two in a hole', () => {
    for (const level of MOLE_LEVELS) {
      const rng = seededRng(level.length);
      let s = moleStart(level);
      while (!s.over && s.ms < 30_000) {
        s = moleAdvance(s, 16, rng).state;
        expect(s.holes).toHaveLength(MOLE_HOLES);
        expect(s.holes.filter((c) => c && !c.dizzy).length).toBeLessThanOrEqual(molePace(s).maxUp);
      }
    }
  });

  it('speeds up "three lives" as moles are hit', () => {
    const start = molePace({ level: 'lives', ms: 0, hits: 0 });
    const later = molePace({ level: 'lives', ms: 0, hits: 40 });
    expect(later.upMs).toBeLessThan(start.upMs);
    expect(later.maxUp).toBeGreaterThan(start.maxUp);
    expect(molePace({ level: 'hard', ms: MOLE_GAME_MS, hits: 0 }).upMs).toBeLessThan(
      molePace({ level: 'hard', ms: 0, hits: 0 }).upMs,
    );
  });

  it('scores well below the plausibility limit even when tapping everything at once', () => {
    for (const level of MOLE_LEVELS) {
      for (const seed of [1, 2, 3]) {
        const s = play(level, seed, 16);
        expect(s.score).toBeGreaterThan(0);
        expect(s.score).toBeLessThan((s.ms / 1000) * MOLE_MAX_POINTS_PER_SECOND * 0.5);
      }
    }
  });
});

describe('Acchiappa la talpa, 1 vs 1 on one device', () => {
  it('brings out the same creatures for both, whatever each one hits', () => {
    const rng = seededRng(3);
    let source = moleStart('medium');
    let players = [moleStart('medium'), moleStart('medium')];
    const seen: [string, string] = ['', ''];
    for (let ms = 0; ms < MOLE_GAME_MS; ms += 16) {
      const step = moleAdvanceShared(source, players, 16, rng);
      source = step.source;
      players = step.players.map((p) => p.state);
      players.forEach((p, i) => {
        for (const [hole, c] of p.holes.entries()) if (c && c.upAt === p.ms) seen[i] += `${hole}${c.kind}${c.upAt};`;
      });
      // Only the first player hits, as soon as something shows.
      const hole = players[0].holes.findIndex((c) => c && !c.dizzy);
      if (hole >= 0) players[0] = moleWhack(players[0], hole).state;
    }
    expect(players.every((p) => p.over)).toBe(true);
    expect(seen[0].length).toBeGreaterThan(100);
    expect(seen[0]).toBe(seen[1]);
    expect(players[0].score).toBeGreaterThan(players[1].score);
    expect(seen[0]).toMatch(/gold|helmet|bunny/);
  });
});

describe('Acchiappa la talpa, 1 vs 1 online', () => {
  const T0 = 1_000_000;
  const start = T0 + MOLE_DUEL_COUNTDOWN_MS;
  /** A duel with `kind` out in hole 4 (id 7), at the start. */
  function duel(kind: MoleKind = 'mole'): MoleDuelState {
    const s = moleDuelSetup(['a', 'b'], { level: 'medium' }, T0);
    s.holes[4] = { id: 7, kind, upAt: start - 200, downAt: start + 1000, hits: 0, dizzy: false, by: null, points: 0 };
    s.nextAt = start + 5000;
    return s;
  }
  const tap = (s: MoleDuelState, who: string, id: number | null, at = start + 100, hole = 4) =>
    moleDuelApply(s, { hole, id }, who, at);

  it('gives the creature to whoever hits it first, and ignores the other tap', () => {
    const s = tap(duel(), 'b', 7);
    expect(s.holes[4]).toMatchObject({ dizzy: true, by: 1, points: 1 });
    expect(s.scores).toEqual([0, 1]);
    const late = tap(s, 'a', 7, start + 120);
    expect(late.scores).toEqual(s.scores);
    expect(late.holes).toEqual(s.holes);
  });

  it('ignores taps faster than a person: right after a creature shows, or in a burst', () => {
    const fresh = { ...duel(), holes: duel().holes.map((c) => c && { ...c, upAt: start + 50 }) };
    expect(tap(fresh, 'a', 7, start + 100).scores).toEqual([0, 0]);
    expect(tap(fresh, 'a', 7, start + 50 + MOLE_MIN_REACTION_MS).scores).toEqual([1, 0]);
    const missed = tap(duel(), 'a', null, start + 100, 0);
    expect(tap(missed, 'a', 7, start + 100 + MOLE_MIN_TAP_GAP_MS - 1).scores).toEqual([0, 0]);
    expect(tap(missed, 'a', 7, start + 100 + MOLE_MIN_TAP_GAP_MS).scores).toEqual([1, 0]);
  });

  it('gives creatures ids nobody can guess', () => {
    const rng = seededRng(9);
    let s = moleDuelSetup(['a', 'b'], { level: 'hard' }, T0);
    const ids: number[] = [];
    for (let now = start; ids.length < 6; now += 50) {
      s = moleDuelAdvance(s, now, rng);
      for (const c of s.holes) if (c && !ids.includes(c.id)) ids.push(c.id);
    }
    const steps = ids.slice(1).map((id, i) => id - ids[i]);
    expect(steps.some((d) => d !== 1)).toBe(true);
  });

  it('ignores taps before the countdown ends, and late taps on a creature gone or replaced', () => {
    expect(tap(duel(), 'a', 7, start - 10).scores).toEqual([0, 0]);
    expect(tap(duel(), 'a', 6).scores).toEqual([0, 0]);
    // Hole 0 looked full but is empty now: no miss; it looked empty and is: a miss.
    const streak = { ...duel(), streaks: [4, 4] };
    expect(tap(streak, 'a', 3, start + 100, 0).streaks).toEqual([4, 4]);
    expect(tap(streak, 'a', null, start + 100, 0).streaks).toEqual([0, 4]);
    expect(tap(streak, 'a', null).streaks).toEqual([4, 4]);
  });

  it('a helmet needs two hits, from anyone; a bunny costs its hitter', () => {
    const once = tap(duel('helmet'), 'a', 7);
    expect(once.scores).toEqual([0, 0]);
    expect(tap(once, 'b', 7, start + 200)).toMatchObject({ scores: [0, 2] });
    const bunny = tap({ ...duel('bunny'), scores: [5, 5] }, 'a', 7);
    expect(bunny.scores).toEqual([3, 5]);
  });

  it('an escaped mole breaks both combos; the game ends after a minute, most points winning', () => {
    const s = moleDuelAdvance({ ...duel(), streaks: [3, 6] }, start + 1000);
    expect(s.streaks).toEqual([0, 0]);
    const end = moleDuelAdvance({ ...s, scores: [4, 9] }, start + 60_000);
    expect(end.over).toBe(true);
    expect(mole.result(end)).toEqual({ winners: ['b'] });
    expect(mole.result({ ...end, scores: [4, 4] })).toEqual({ winners: [] });
    expect(mole.deadline!(end)).toBeNull();
  });

  it('shows times from now, without when creatures go down', () => {
    const v = moleDuelView(duel(), 'b', T0 + 1000);
    expect(v).toMatchObject({ me: 1, startsIn: 2000, timeLeft: 60_000 });
    expect(v.holes[4]).not.toHaveProperty('downAt');
  });

  it('plays a whole duel with the server clock: deadlines, taps and a result', () => {
    const rng = seededRng(5);
    let s = moleDuelSetup(['a', 'b'], { level: 'hard' }, T0);
    let now = T0;
    let taps = 0;
    while (!mole.result(s)) {
      now = mole.deadline!(s)!;
      s = moleDuelAdvance(s, now, rng);
      // A creature out long enough to be seen goes to "a" two times out of three.
      s.holes.forEach((c, hole) => {
        if (c && !c.dizzy && c.kind !== 'bunny' && now - c.upAt >= MOLE_MIN_REACTION_MS) {
          s = moleDuelApply(s, { hole, id: c.id }, taps++ % 3 ? 'a' : 'b', now, rng);
        }
      });
    }
    expect(now).toBe(start + 60_000);
    expect(s.scores[1]).toBeGreaterThan(0);
    expect(s.scores[0]).toBeGreaterThan(s.scores[1]);
    expect(mole.result(s)).toEqual({ winners: ['a'] });
  });
});
