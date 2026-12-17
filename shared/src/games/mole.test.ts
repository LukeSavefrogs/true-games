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
  type MoleCritter,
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
