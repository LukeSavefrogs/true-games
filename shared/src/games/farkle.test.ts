import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  farkle,
  farkleCombos,
  farkleCpuMove,
  farkleIsFarkle,
  farkleScore,
  FARKLE_MODES,
  FARKLE_OPTIONS,
  FARKLE_TURN_SECONDS,
  type FarkleState,
} from './farkle';

/** Makes the next rolls show these dice, one roll per array. */
function rigRolls(...rolls: number[][]) {
  const values = rolls.flat();
  let i = 0;
  vi.spyOn(Math, 'random').mockImplementation(() => (values[i++ % values.length] - 1) / 6 + 0.01);
}

const setup = (n = 2, options = {}) =>
  farkle.setup(
    Array.from({ length: n }, (_, i) => `p${i}`),
    options,
  );

function play(s: FarkleState, move: unknown): FarkleState {
  const player = farkle.currentPlayer(s)!;
  const check = farkle.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return farkle.applyMove(s, check.move, player);
}

afterEach(() => vi.restoreAllMocks());

describe('farkle scoring', () => {
  it.each([
    [[1], 100],
    [[5], 50],
    [[1, 5], 150],
    [[2, 2, 2], 200],
    [[1, 1, 1], 1000],
    [[6, 6, 6], 600],
    [[3, 3, 3, 3], 1000],
    [[1, 1, 1, 1], 1100],
    [[4, 4, 4, 4, 4], 2000],
    [[2, 2, 2, 2, 2, 2], 3000],
    [[1, 2, 3, 4, 5, 6], 1500],
    [[2, 2, 3, 3, 6, 6], 1500],
    [[2, 2, 2, 3, 3, 3], 2500],
    [[1, 1, 1, 5, 5, 5], 2500],
    [[5, 5, 5, 1], 600],
  ])('%j is worth %i', (dice, points) => {
    expect(farkleScore(dice)?.points).toBe(points);
  });

  it('rejects groups with a die that does not score', () => {
    expect(farkleScore([1, 2])).toBeNull();
    expect(farkleScore([3, 3])).toBeNull();
    expect(farkleScore([])).toBeNull();
  });

  it('lists the combinations in a roll', () => {
    expect(farkleCombos([1, 2, 3, 4, 5, 6])).toEqual(['one', 'five', 'straight']);
    expect(farkleCombos([4, 4, 4, 4, 2, 3])).toEqual(['three', 'four']);
    expect(farkleCombos([2, 2, 3, 3, 6, 6])).toEqual(['three-pairs']);
    expect(farkleIsFarkle([2, 3, 4, 6, 6, 2])).toBe(true);
    expect(farkleIsFarkle([2, 3])).toBe(true);
  });

  it('leaves the six-dice combinations out of the basic set', () => {
    expect(farkleScore([1, 2, 3, 4, 5, 6], 'basic')).toBeNull();
    expect(farkleScore([2, 2, 3, 3, 6, 6], 'basic')).toBeNull();
    expect(farkleScore([2, 2, 2, 3, 3, 3], 'basic')?.points).toBe(500);
    expect(farkleCombos([1, 2, 3, 4, 5, 6], 'basic')).toEqual(['one', 'five']);
    expect(farkleIsFarkle([2, 2, 3, 3, 6, 6], 'basic')).toBe(true);
  });

  it('labels the options with the right numbers', () => {
    const label = (id: string, value: string) =>
      FARKLE_OPTIONS.find((o) => o.id === id)!.choices!.find((c) => c.value === value)!.label;
    const format = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
    expect(label('mode', 'quick')).toContain(`${format(FARKLE_MODES.quick.target)} points`);
    expect(label('mode', 'classic')).toContain(`${format(FARKLE_MODES.classic.target)} points`);
    expect(label('mode', 'classic')).toContain(`${FARKLE_MODES.classic.entry} to get on the board`);
    expect(label('timer', 'turn20')).toContain(`${FARKLE_TURN_SECONDS.turn20} seconds`);
    expect(label('timer', 'turn40')).toContain(`${FARKLE_TURN_SECONDS.turn40} seconds`);
  });
});

describe('farkle turns', () => {
  it('sets dice aside, rolls the rest and banks', () => {
    rigRolls([1, 5, 2, 3, 4, 4], [1, 2, 2, 3, 4, 6]);
    let s = play(setup(), { type: 'roll' });
    expect(s.phase).toBe('pick');
    s = play(s, { type: 'keep', picks: [0], then: 'roll' });
    expect(s.turnPoints).toBe(100);
    expect(s.dice).toHaveLength(5);
    // The roll is rigged to start with a 1.
    s = play(s, { type: 'keep', picks: [0], then: 'bank' });
    expect(s.banked).toEqual([200, 0]);
    expect(s.turn).toBe(1);
    expect(s.phase).toBe('roll');
  });

  it('loses the turn points on a farkle', () => {
    rigRolls([1, 2, 2, 3, 4, 6], [2, 3, 4, 6, 6]);
    let s = play(setup(), { type: 'roll' });
    s = play(s, { type: 'keep', picks: [0], then: 'roll' });
    expect(s.last).toMatchObject({ event: 'farkle', points: 100 });
    expect(s.banked).toEqual([0, 0]);
    expect(s.turn).toBe(1);
  });

  it('rolls all six dice again after Hot Dice', () => {
    rigRolls([1, 2, 3, 4, 5, 6], [1, 1, 1, 2, 3, 4]);
    let s = play(setup(), { type: 'roll' });
    s = play(s, { type: 'keep', picks: [0, 1, 2, 3, 4, 5], then: 'roll' });
    expect(s.last?.event).toBe('hot-dice');
    expect(s.dice).toHaveLength(6);
    expect(s.turnPoints).toBe(1500);
  });

  it('ends the turn on three pairs with the basic combinations', () => {
    rigRolls([2, 2, 3, 3, 6, 6]);
    expect(play(setup(2, { combos: 'basic' }), { type: 'roll' }).last?.event).toBe('farkle');
    expect(play(setup(), { type: 'roll' }).phase).toBe('pick');
  });

  it('plays games saved without the option with every combination', () => {
    rigRolls([2, 2, 3, 3, 6, 6]);
    const { combos: _, ...saved } = setup();
    expect(play(saved, { type: 'roll' }).phase).toBe('pick');
  });

  it('refuses dice that do not score', () => {
    rigRolls([1, 2, 2, 3, 4, 6]);
    const s = play(setup(), { type: 'roll' });
    expect(farkle.checkMove(s, { type: 'keep', picks: [0, 1], then: 'roll' }, 'p0').ok).toBe(false);
    expect(farkle.checkMove(s, { type: 'keep', picks: [], then: 'roll' }, 'p0').ok).toBe(false);
    expect(farkle.checkMove(s, { type: 'keep', picks: [0, 0], then: 'roll' }, 'p0').ok).toBe(false);
    expect(farkle.checkMove(s, { type: 'roll' }, 'p0').ok).toBe(false);
  });

  it('needs 500 points in one turn to enter the classic game', () => {
    rigRolls([1, 2, 2, 3, 4, 6]);
    const s = play(setup(2, { mode: 'classic' }), { type: 'roll' });
    expect(s.target).toBe(10000);
    expect(farkle.checkMove(s, { type: 'keep', picks: [0], then: 'bank' }, 'p0').ok).toBe(false);
    expect(farkle.checkMove({ ...s, banked: [600, 0] }, { type: 'keep', picks: [0], then: 'bank' }, 'p0').ok).toBe(
      true,
    );
  });

  it('gives everyone else one last turn after the target is reached', () => {
    rigRolls([1, 2, 2, 3, 4, 6]);
    let s: FarkleState = { ...setup(4), banked: [3950, 3000, 3000, 3000] };
    s = play(s, { type: 'roll' });
    s = play(s, { type: 'keep', picks: [0], then: 'bank' });
    expect(s.finalBy).toBe(0);
    expect(farkle.result(s)).toBeNull();
    for (let p = 1; p <= 3; p++) {
      expect(s.turn).toBe(p);
      s = play(s, { type: 'roll' });
      s = play(s, { type: 'keep', picks: [s.dice.indexOf(1)], then: p === 2 ? 'roll' : 'bank' });
      if (p === 2) s = play(s, { type: 'keep', picks: [s.dice.indexOf(1)], then: 'bank' });
    }
    expect(farkle.result(s)).toEqual({ winners: ['p0'] });
  });

  it('plays on by itself when time runs out', () => {
    rigRolls([1, 5, 2, 3, 4, 4]);
    let s = setup(2, { timer: 'turn20' });
    s = farkle.expire!(s, s.deadline!);
    expect(s.phase).toBe('pick');
    s = farkle.expire!(s, s.deadline!);
    expect(s.last).toMatchObject({ event: 'timeout', points: 150 });
    expect(s.banked).toEqual([150, 0]);
  });

  it('is played by 2 to 4 players', () => {
    expect([farkle.minPlayers, farkle.maxPlayers]).toEqual([2, 4]);
  });
});

describe('farkle computer', () => {
  it('keeps rolling in the last round until it beats the leader', () => {
    rigRolls([1, 2, 2, 3, 4, 6]);
    let s: FarkleState = { ...setup(), banked: [4200, 3000], finalBy: 0, turn: 1 };
    s = play(s, { type: 'roll' });
    expect(farkleCpuMove({ ...s, turnPoints: 900 }, 'medium')).toMatchObject({ then: 'roll' });
    expect(farkleCpuMove({ ...s, turnPoints: 1200 }, 'medium')).toMatchObject({ then: 'bank' });
  });
});
