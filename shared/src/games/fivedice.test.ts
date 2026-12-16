import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FIVEDICE_BOXES,
  FIVEDICE_ROUNDS,
  fivedice,
  fiveDiceCpuMove,
  fiveDiceScore,
  fiveDiceTotals,
  type FiveDiceBox,
  type FiveDiceLevel,
  type FiveDiceSheet,
  type FiveDiceState,
} from './fivedice';

/** Makes the next dice rolled show these faces, in order. */
function rig(...faces: number[]) {
  let i = 0;
  vi.spyOn(Math, 'random').mockImplementation(() => (faces[i++ % faces.length] - 1) / 6 + 0.01);
}

const setup = () => fivedice.setup(['a', 'b']);

function play(s: FiveDiceState, move: unknown): FiveDiceState {
  const player = fivedice.currentPlayer(s)!;
  const check = fivedice.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return fivedice.applyMove(s, check.move, player);
}

const sheet = (values: Partial<Record<FiveDiceBox, number>>) =>
  Object.fromEntries(FIVEDICE_BOXES.map((b) => [b, values[b] ?? null])) as FiveDiceSheet;

afterEach(() => vi.restoreAllMocks());

describe('5 Dice scoring', () => {
  it.each<[FiveDiceBox, number[], number]>([
    ['ones', [1, 1, 3, 4, 1], 3],
    ['fours', [4, 4, 2, 4, 6], 12],
    ['sixes', [1, 2, 3, 4, 5], 0],
    ['three-kind', [3, 3, 3, 5, 6], 20],
    ['three-kind', [3, 3, 2, 5, 6], 0],
    ['four-kind', [2, 2, 2, 2, 6], 14],
    ['four-kind', [2, 2, 2, 6, 6], 0],
    ['full', [2, 2, 3, 3, 3], 25],
    ['full', [3, 3, 3, 3, 3], 0],
    ['small', [1, 2, 3, 4, 6], 30],
    ['small', [6, 3, 4, 5, 3], 30],
    ['small', [1, 2, 3, 5, 6], 0],
    ['large', [2, 3, 4, 5, 6], 40],
    ['large', [1, 2, 3, 4, 6], 0],
    ['five', [5, 5, 5, 5, 5], 50],
    ['five', [5, 5, 5, 5, 1], 0],
    ['chance', [1, 2, 3, 4, 6], 16],
  ])('%s with %j is worth %i', (box, dice, points) => {
    expect(fiveDiceScore(box, dice)).toBe(points);
  });

  it('adds the bonus from 63 points in the upper section', () => {
    const upper = { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 };
    expect(fiveDiceTotals(sheet(upper), 0)).toMatchObject({ upper: 63, bonus: 35, total: 98 });
    expect(fiveDiceTotals(sheet({ ...upper, sixes: 12 }), 0)).toMatchObject({ upper: 57, bonus: 0, total: 57 });
  });

  it('counts 100 points for every further five', () => {
    expect(fiveDiceTotals(sheet({ five: 50, chance: 20 }), 2).total).toBe(270);
  });
});

describe('5 Dice turns', () => {
  it('rolls all the dice, then only the free ones', () => {
    rig(1, 2, 3, 4, 5);
    let s = play(setup(), { type: 'roll', hold: [] });
    expect(s.dice).toEqual([1, 2, 3, 4, 5]);
    rig(6, 6);
    s = play(s, { type: 'roll', hold: [0, 2, 4] });
    expect(s.dice).toEqual([1, 6, 3, 6, 5]);
    expect(s.held).toEqual([true, false, true, false, true]);
    expect(s.rolls).toBe(2);
  });

  it('allows three rolls at most', () => {
    let s = setup();
    for (let i = 0; i < 3; i++) s = play(s, { type: 'roll', hold: [] });
    expect(fivedice.checkMove(s, { type: 'roll', hold: [] }, 'a')).toMatchObject({ ok: false });
  });

  it('rejects bad moves', () => {
    const s = setup();
    expect(fivedice.checkMove(s, { type: 'roll', hold: [] }, 'b')).toMatchObject({ ok: false });
    expect(fivedice.checkMove(s, { type: 'roll', hold: [0] }, 'a')).toMatchObject({ ok: false });
    expect(fivedice.checkMove(s, { type: 'score', box: 'chance' }, 'a')).toMatchObject({ ok: false });
    const rolled = play(s, { type: 'roll', hold: [] });
    expect(fivedice.checkMove(rolled, { type: 'score', box: 'nope' }, 'a')).toMatchObject({ ok: false });
    expect(fivedice.checkMove(rolled, { type: 'roll', hold: [0, 1, 2, 3, 4] }, 'a')).toMatchObject({ ok: false });
    expect(fivedice.checkMove(rolled, { type: 'roll', hold: [0, 0] }, 'a')).toMatchObject({ ok: false });
  });

  it('fills a box, even with 0 points, and passes the turn', () => {
    rig(1, 2, 3, 4, 6);
    let s = play(setup(), { type: 'roll', hold: [] });
    s = play(s, { type: 'score', box: 'five' });
    expect(s.sheets[0].five).toBe(0);
    expect(s.turn).toBe(1);
    expect(s.dice).toEqual([]);
    expect(s.last).toMatchObject({ player: 0, box: 'five', points: 0 });
    rig(2, 2, 2, 2, 2);
    s = play(s, { type: 'roll', hold: [] });
    expect(fivedice.checkMove({ ...s, turn: 0 }, { type: 'score', box: 'five' }, 'a')).toMatchObject({ ok: false });
  });

  it('gives +100 for a further five only once the 5 Dice box holds 50', () => {
    rig(4);
    let s = setup();
    s = { ...s, sheets: [sheet({ five: 50 }), sheet({ five: 0 })] };
    s = play(play(s, { type: 'roll', hold: [] }), { type: 'score', box: 'fours' });
    expect(s.extraFives).toEqual([1, 0]);
    expect(s.last?.extra).toBe(true);
    s = play(play(s, { type: 'roll', hold: [] }), { type: 'score', box: 'fours' });
    expect(s.extraFives).toEqual([1, 0]);
  });

  it('ends after 13 rounds each, highest total wins', () => {
    rig(6);
    let s = setup();
    for (let i = 0; i < 2 * FIVEDICE_ROUNDS; i++) {
      const free = FIVEDICE_BOXES.filter((b) => s.sheets[s.turn][b] === null);
      // Player a fills the boxes in order, b backwards (b scores 5 Dice first).
      const box = s.turn === 0 ? free[0] : free[free.length - 1];
      s = play(play(s, { type: 'roll', hold: [] }), { type: 'score', box });
    }
    expect(s.winners).not.toBeNull();
    const totals = s.sheets.map((x, i) => fiveDiceTotals(x, s.extraFives[i]).total);
    expect(totals[1]).toBeGreaterThan(totals[0]);
    expect(fivedice.result(s)).toEqual({ winners: ['b'] });
    expect(fivedice.currentPlayer(s)).toBeNull();
  });

  it('is a draw on equal totals', () => {
    rig(6);
    let s = setup();
    for (let i = 0; i < 2 * FIVEDICE_ROUNDS; i++) {
      const box = FIVEDICE_BOXES.find((b) => s.sheets[s.turn][b] === null)!;
      s = play(play(s, { type: 'roll', hold: [] }), { type: 'score', box });
    }
    expect(fivedice.result(s)).toEqual({ winners: [] });
  });
});

describe('5 Dice with more players and the computer', () => {
  it('plays 3 and 4 players in turn', () => {
    let s = fivedice.setup(['a', 'b', 'c', 'd']);
    expect(s.sheets).toHaveLength(4);
    for (let i = 0; i < 4; i++) s = play(play(s, { type: 'roll', hold: [] }), { type: 'score', box: 'chance' });
    expect(s.turn).toBe(0);
    expect(s.sheets.every((x) => x.chance !== null)).toBe(true);
  });

  it('the stronger computer scores more on average', () => {
    // Same seeded dice for both levels, so the test always gives the same result.
    const average = (level: FiveDiceLevel) => {
      let seed = 7;
      vi.spyOn(Math, 'random').mockImplementation(() => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      });
      let sum = 0;
      for (let g = 0; g < 8; g++) {
        let s = fivedice.setup(['a', 'b']);
        while (!s.winners) s = fivedice.applyMove(s, fiveDiceCpuMove(s, level), s.players[s.turn]);
        sum += fiveDiceTotals(s.sheets[0], s.extraFives[0]).total;
      }
      vi.restoreAllMocks();
      return sum / 8;
    };
    expect(average('difficile')).toBeGreaterThan(average('facile'));
  }, 30_000);
});
