import { describe, expect, it } from 'vitest';
import {
  domino,
  dominoCpuMove,
  dominoEnds,
  dominoPlayable,
  dominoSet,
  dominoView,
  DOMINO_OPTIONS,
  DOMINO_TARGETS,
  DOMINO_TURN_SECONDS,
  handPips,
  isDouble,
  sameTile,
  type DominoMove,
  type DominoState,
  type DominoTile,
} from './domino';

const setup = (n = 2, options: Record<string, string> = {}) =>
  domino.setup(
    Array.from({ length: n }, (_, i) => `p${i}`),
    options,
  );

/** A hand-made state: the given hands and stock, line empty, `p0` opens with `opener`. */
function fixed(hands: DominoTile[][], stock: DominoTile[] = [], options: Record<string, string> = {}): DominoState {
  const s = setup(hands.length, options);
  return { ...s, hands, stock, opener: hands[0][0], turn: 0 };
}

function move(s: DominoState, m: DominoMove | Record<string, unknown>) {
  const player = domino.currentPlayer(s)!;
  const check = domino.checkMove(s, m, player);
  if (!check.ok) throw new Error(check.error);
  return domino.applyMove(s, check.move, player);
}

describe('domino', () => {
  it('has 28 different tiles', () => {
    const set = dominoSet();
    expect(set).toHaveLength(28);
    expect(set.filter(isDouble)).toHaveLength(7);
    expect(new Set(set.map((t) => t.join())).size).toBe(28);
  });

  it('deals 7 tiles each, the rest to the stock', () => {
    const two = setup(2);
    expect(two.hands.map((h) => h.length)).toEqual([7, 7]);
    expect(two.stock).toHaveLength(14);
    const four = setup(4);
    expect(four.stock).toHaveLength(0);
    expect(four.pairs).toBe(true);
    expect(setup(4, { teams: 'all' }).pairs).toBe(false);
  });

  it('starts with whoever holds the highest double, who must open with it', () => {
    const s = setup(4);
    const doubles = s.hands.flat().filter(isDouble);
    const top = Math.max(...doubles.map((t) => t[0]));
    expect(s.opener).toEqual([top, top]);
    expect(s.hands[s.turn].some((t) => sameTile(t, [top, top]))).toBe(true);
    expect(dominoPlayable(s, s.hands[s.turn])).toEqual([s.opener]);
  });

  it('attaches tiles to the matching end, turning them', () => {
    let s = fixed(
      [
        [
          [6, 6],
          [6, 2],
          [1, 1],
        ],
        [
          [3, 6],
          [0, 0],
          [5, 5],
        ],
      ],
      [],
      { length: 'single' },
    );
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    expect(dominoEnds(s)).toEqual([6, 6]);
    s = move(s, { type: 'play', tile: [3, 6], end: 'right' });
    expect(s.right).toEqual([[6, 3]]);
    expect(dominoEnds(s)).toEqual([6, 3]);
    // Only one end fits: it is chosen by itself.
    s = move(s, { type: 'play', tile: [2, 6] });
    expect(s.left).toEqual([[6, 2]]);
    expect(domino.checkMove(s, { type: 'play', tile: [5, 5], end: 'left' }, 'p1')).toMatchObject({ ok: false });
  });

  it('asks where to attach a tile that fits both ends', () => {
    let s = fixed([
      [
        [6, 6],
        [6, 1],
      ],
      [
        [6, 3],
        [3, 3],
      ],
    ]);
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    s = move(s, { type: 'play', tile: [6, 3], end: 'left' });
    // Ends 3 and 6: the 6-1 fits only on the right.
    expect(dominoEnds(s)).toEqual([3, 6]);
    s = {
      ...s,
      hands: [
        [
          [3, 6],
          [1, 1],
        ],
        s.hands[1],
      ],
    };
    expect(domino.checkMove(s, { type: 'play', tile: [3, 6] }, 'p0')).toMatchObject({ ok: false });
    expect(domino.checkMove(s, { type: 'play', tile: [3, 6], end: 'right' }, 'p0').ok).toBe(true);
  });

  it('draws only without playable tiles, and passes with an empty stock', () => {
    let s = fixed(
      [
        [
          [6, 6],
          [0, 1],
        ],
        [
          [2, 3],
          [4, 4],
        ],
      ],
      [
        [5, 5],
        [6, 2],
      ],
    );
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    expect(domino.checkMove(s, { type: 'draw' }, 'p1').ok).toBe(true);
    s = move(s, { type: 'draw' });
    expect(s.turn).toBe(1);
    expect(domino.checkMove(s, { type: 'draw' }, 'p1')).toMatchObject({ ok: false });
    s = move(s, { type: 'play', tile: [6, 2], end: 'right' });
    // p0 holds 0-1 only, the stock holds 5-5: it draws it and the turn passes.
    expect(s.turn).toBe(0);
    s = move(s, { type: 'draw' });
    expect(s.stock).toHaveLength(0);
    expect(s.turn).toBe(1);
    expect(s.last).toMatchObject({ seat: 0, kind: 'draw' });
  });

  it('scores the pips left to the opponents when a player goes out (single hand)', () => {
    let s = fixed(
      [
        [[6, 6]],
        [
          [2, 3],
          [4, 4],
        ],
      ],
      [],
      { length: 'single' },
    );
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    expect(s.winners).toEqual([0]);
    expect(s.summary).toMatchObject({ kind: 'domino', seat: 0, side: 0, points: 13 });
    expect(domino.result(s)).toEqual({ winners: ['p0'] });
  });

  it('a blocked hand goes to the lowest total, a tie is a draw', () => {
    // After 6-6 nobody holds a 6 and the stock is empty.
    const blocked = (b: DominoTile[]) =>
      move(
        fixed(
          [
            [
              [6, 6],
              [1, 1],
            ],
            b,
          ],
          [],
          { length: 'single' },
        ),
        { type: 'play', tile: [6, 6], end: 'left' },
      );
    expect(blocked([[0, 1]]).summary).toMatchObject({ kind: 'blocked', side: 1, points: 2 });
    expect(blocked([[0, 2]]).winners).toEqual([]);
    expect(domino.result(blocked([[0, 2]]))).toEqual({ winners: [] });
  });

  it('teams add up the pips of both partners', () => {
    let s = fixed([[[6, 6]], [[1, 2]], [[5, 5]], [[0, 3]]], [], { length: 'single' });
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    expect(s.summary).toMatchObject({ side: 0, points: 6, pips: [10, 6] });
    expect(domino.result(s)).toEqual({ winners: ['p0', 'p2'] });
  });

  it('with points, deals a new hand until someone reaches the target', () => {
    let s = fixed(
      [
        [[6, 6]],
        [
          [5, 5],
          [4, 4],
        ],
      ],
      [],
      { length: '50' },
    );
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    expect(s.winners).toBeNull();
    expect(s.scores).toEqual([18, 0]);
    expect(s.round).toBe(2);
    expect(s.hands.flat()).toHaveLength(14);
    expect(s.center).toBeNull();
    s = {
      ...fixed(
        [
          [[6, 6]],
          [
            [5, 5],
            [4, 6],
            [6, 5],
            [3, 3],
          ],
        ],
        [],
        { length: '50' },
      ),
      scores: [18, 0],
      round: 2,
    };
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    expect(s.winners).toEqual([0]);
    expect(s.scores).toEqual([18 + 37, 0]);
  });

  it('plays by itself when the time runs out', () => {
    const s = setup(2, { timer: '15' });
    expect(s.deadline).not.toBeNull();
    expect(domino.expire!(s, s.deadline! - 1)).toBe(s);
    const next = domino.expire!(s, s.deadline!);
    expect(next.center).toEqual(s.opener);
    expect(next.last?.auto).toBe(true);
    expect(setup(2).deadline).toBeNull();
  });

  it('on timeout keeps drawing until a tile fits, then plays it', () => {
    let s = fixed(
      [
        [
          [6, 6],
          [0, 1],
        ],
        [
          [2, 3],
          [4, 4],
        ],
      ],
      [
        [1, 1],
        [5, 6],
        [0, 0],
        [2, 2],
      ],
      { timer: '15' },
    );
    s = move(s, { type: 'play', tile: [6, 6], end: 'left' });
    const next = domino.expire!(s, s.deadline!);
    // p1 draws 2-2 and 0-0 (no 6), then 5-6, and plays it.
    expect(next.turn).toBe(0);
    expect(next.hands[1]).toHaveLength(4);
    expect(next.stock).toEqual([[1, 1]]);
    expect(next.last).toMatchObject({ seat: 1, kind: 'play', auto: true });
  });

  it('hides the other hands and the stock', () => {
    const s = setup(2);
    const v = dominoView(s, 'p1');
    expect(v.hand).toEqual(s.hands[1]);
    expect(v).not.toHaveProperty('hands');
    expect(v).not.toHaveProperty('stock');
    expect(v.stockCount).toBe(14);
    expect(dominoView(s, null).hand).toBeNull();
  });

  it('the CPU only makes valid moves', () => {
    for (let k = 0; k < 20; k++) {
      let s = setup(k % 2 ? 4 : 2, { length: 'single' });
      while (!s.winners) {
        const p = domino.currentPlayer(s)!;
        const check = domino.checkMove(s, dominoCpuMove(dominoView(s, p)), p);
        expect(check.ok).toBe(true);
        if (check.ok) s = domino.applyMove(s, check.move, p);
      }
      expect(handPips(s.summary!.hands.flat())).toBe(s.summary!.pips.reduce((a, b) => a + b, 0));
    }
  });

  it('labels match the constants', () => {
    const labels = DOMINO_OPTIONS.flatMap((o) => o.choices.map((c) => c.label)).join(' ');
    for (const n of Object.values(DOMINO_TARGETS)) expect(labels).toContain(String(n));
    for (const n of Object.values(DOMINO_TURN_SECONDS)) expect(labels).toContain(`${n} seconds`);
  });

  it('plays in 2 or 4 and in couples only in 4', () => {
    expect(domino.checkPlayers!(3)).not.toBeNull();
    expect(domino.teams!(4, { teams: 'pairs' })).toEqual([0, 1, 0, 1]);
    expect(domino.teams!(4, { teams: 'all' })).toBeNull();
    expect(domino.teams!(2)).toBeNull();
  });
});
