import { describe, expect, it } from 'vitest';
import {
  burraco,
  burracoArrange,
  burracoCpuMove,
  burracoDeck,
  burracoScoreHand,
  burracoValue,
  burracoView,
  BURRACO_SUMMARY_MS,
  type BurracoCard,
  type BurracoMeld,
  type BurracoMove,
  type BurracoState,
} from './burraco';

let nextId = 1000;
/** Suits: 0 hearts, 1 diamonds, 2 spades, 3 clubs. */
const c = (rank: number, suit: number | null = 0): BurracoCard => ({
  id: nextId++,
  rank,
  suit: rank === 0 ? null : suit,
});
const ranks = (cards: BurracoCard[]) => cards.map((x) => x.rank);

/** A 1 against 1 hand in play: a's turn, before drawing. */
function playing(over: Partial<BurracoState> = {}): BurracoState {
  const s = burraco.setup(['a', 'b'], { format: '1v1', target: 'classica', timer: 'none' });
  return {
    ...s,
    turn: 0,
    phase: 'draw',
    hands: [
      [c(5), c(6), c(7), c(9, 2), c(9, 3)],
      [c(4, 1), c(4, 2), c(12, 3)],
    ],
    deck: Array.from({ length: 20 }, () => c(13, 1)),
    discard: [c(8)],
    ...over,
  };
}

const apply = (s: BurracoState, move: BurracoMove, player = s.seats[s.turn]) => {
  const check = burraco.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return burraco.applyMove(s, check.move, player);
};

const error = (s: BurracoState, move: unknown, player = s.seats[s.turn]) => {
  const check = burraco.checkMove(s, move, player);
  return check.ok ? null : check.error;
};

const meld = (cards: BurracoCard[], team = 0, id = 1): BurracoMeld => ({ id, team, ...burracoArrange(cards)! });

describe('burraco cards', () => {
  it('has 108 cards with 4 jokers', () => {
    const deck = burracoDeck();
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((x) => x.id)).size).toBe(108);
    expect(deck.filter((x) => x.rank === 0)).toHaveLength(4);
  });

  it('values the cards', () => {
    expect([0, 2, 1, 13, 8, 7, 3].map((r) => burracoValue(c(r)))).toEqual([30, 20, 15, 10, 10, 5, 5]);
  });
});

describe('burraco melds', () => {
  it('makes sequences of one suit', () => {
    expect(burracoArrange([c(7), c(5), c(6)])).toMatchObject({ kind: 'seq', wild: null });
    expect(ranks(burracoArrange([c(7), c(5), c(6)])!.cards)).toEqual([5, 6, 7]);
    expect(burracoArrange([c(5), c(6), c(7, 1)])).toBeNull();
    expect(burracoArrange([c(5), c(6), c(8)])).toBeNull();
  });

  it('puts the ace low or high, never both ends wrapping', () => {
    expect(ranks(burracoArrange([c(1), c(2), c(3)])!.cards)).toEqual([1, 2, 3]);
    expect(ranks(burracoArrange([c(12), c(13), c(1)])!.cards)).toEqual([12, 13, 1]);
    expect(burracoArrange([c(13), c(1), c(2)])?.wild).not.toBeNull();
  });

  it('fills a gap with a wild card, at most one', () => {
    const joker = c(0);
    const seq = burracoArrange([c(5), c(7), joker])!;
    expect(seq.wild).toBe(joker.id);
    expect(seq.cards[1]).toBe(joker);
    expect(burracoArrange([c(5), c(8), c(0)])).toBeNull();
    expect(burracoArrange([c(5), c(0), c(0)])).toBeNull();
    expect(burracoArrange([c(5), c(6), c(2, 2), c(0)])).toBeNull();
  });

  it('counts a 2 in its place as natural', () => {
    expect(burracoArrange([c(1), c(2), c(3), c(4)])?.wild).toBeNull();
    const two = c(2, 3);
    expect(burracoArrange([c(3), c(4), two])?.wild).toBe(two.id);
    // A natural 2 and a joker together.
    expect(burracoArrange([c(2), c(3), c(5), c(0)])).toMatchObject({ kind: 'seq' });
  });

  it('makes groups of the same rank, with one wild card', () => {
    expect(burracoArrange([c(9, 0), c(9, 1), c(9, 3)])).toMatchObject({ kind: 'group', wild: null });
    expect(burracoArrange([c(9, 0), c(9, 1), c(2, 3)])).toMatchObject({ kind: 'group' });
    expect(burracoArrange([c(9, 0), c(2, 1), c(0)])).toBeNull();
    expect(burracoArrange([c(2, 0), c(2, 1), c(2, 3)])).toBeNull();
  });

  it('keeps the kind when attaching', () => {
    expect(burracoArrange([c(9, 0), c(9, 1), c(9, 3), c(9, 2)], 'seq')).toBeNull();
    expect(burracoArrange([c(5), c(6), c(7), c(8)], 'group')).toBeNull();
  });

  it('moves the wild card when its natural card arrives', () => {
    const joker = c(0);
    const seq = burracoArrange([c(5), joker, c(7), c(6)])!;
    expect(ranks(seq.cards)).toEqual([5, 6, 7, 0]);
  });
});

describe('burraco seats', () => {
  it('fills the empty seats with the computer', () => {
    expect(burraco.setup(['a'], { format: '1v1' }).seats).toEqual(['a', 'cpu1']);
    expect(burraco.setup(['a', 'b'], { format: '2v2', pairing: 'together' }).seats).toEqual(['a', 'cpu1', 'b', 'cpu2']);
    expect(burraco.setup(['a', 'b'], { format: '2v2', pairing: 'against' }).seats).toEqual(['a', 'b', 'cpu1', 'cpu2']);
    expect(burraco.setup(['a', 'b', 'c'], { format: '2v2' }).cpu).toEqual([false, false, false, true]);
    expect(burraco.setup(['a', 'b', 'c', 'd'], { format: '2v2' }).cpu).toEqual([false, false, false, false]);
    expect(() => burraco.setup(['a', 'b', 'c'], { format: '1v1' })).toThrow();
  });

  it('awards points only without the computer', () => {
    expect(burraco.participants(burraco.setup(['a', 'b'], { format: '1v1' }))).toEqual(['a', 'b']);
    expect(burraco.participants(burraco.setup(['a', 'b'], { format: '2v2' }))).toEqual([]);
  });

  it('deals 11 cards, two pozzetti and one discard', () => {
    const s = burraco.setup(['a', 'b', 'c', 'd'], { format: '2v2' });
    expect(s.hands.map((h) => h.length)).toEqual([11, 11, 11, 11]);
    expect(s.pozzetti.map((p) => p.length)).toEqual([11, 11]);
    expect(s.discard).toHaveLength(1);
    expect(s.deck).toHaveLength(108 - 44 - 22 - 1);
    expect(s.took).toEqual([false, false]);
  });
});

describe('burraco turns', () => {
  it('draws from the deck or takes all the discards', () => {
    const s = playing({ discard: [c(8), c(4, 3)] });
    expect(error(s, { type: 'discard', card: s.hands[0][0].id })).not.toBeNull();
    const drawn = apply(s, { type: 'draw' });
    expect(drawn.hands[0]).toHaveLength(6);
    expect(drawn.phase).toBe('play');
    expect(error(drawn, { type: 'draw' })).not.toBeNull();
    const taken = apply(s, { type: 'pickup' });
    expect(taken.hands[0]).toHaveLength(7);
    expect(taken.discard).toHaveLength(0);
  });

  it("doesn't discard at once a single card taken from the discards", () => {
    const s = apply(playing(), { type: 'pickup' });
    const eight = s.hands[0].find((x) => x.rank === 8)!;
    expect(error(s, { type: 'discard', card: eight.id })).not.toBeNull();
  });

  it('lays down melds and attaches to its own only', () => {
    let s = apply(playing(), { type: 'pickup' });
    const [five, six, seven] = s.hands[0];
    const eight = s.hands[0].find((x) => x.rank === 8)!;
    s = apply(s, { type: 'meld', cards: [five.id, six.id, seven.id] });
    expect(s.melds).toHaveLength(1);
    s = apply(s, { type: 'attach', meld: s.melds[0].id, cards: [eight.id] });
    expect(ranks(s.melds[0].cards)).toEqual([5, 6, 7, 8]);
    const other = { ...s, melds: [...s.melds, meld([c(10, 1), c(11, 1), c(12, 1)], 1, 9)] };
    expect(error(other, { type: 'attach', meld: 9, cards: [s.hands[0][0].id] })).not.toBeNull();
    expect(error(s, { type: 'meld', cards: [s.hands[0][0].id] })).not.toBeNull();
  });

  it('discards and passes the turn', () => {
    let s = apply(playing(), { type: 'draw' });
    s = apply(s, { type: 'discard', card: s.hands[0][0].id });
    expect(s.turn).toBe(1);
    expect(s.phase).toBe('draw');
    expect(s.discard).toHaveLength(2);
  });

  it('takes the pozzetto when the hand runs out laying down ("in volo")', () => {
    let s = playing({ hands: [[c(5), c(6)], [c(4, 1)]] });
    s = apply(s, { type: 'draw' }); // a K of diamonds
    s = { ...s, hands: [[c(5), c(6), c(7)], s.hands[1]] };
    s = apply(s, { type: 'meld', cards: s.hands[0].map((x) => x.id) });
    expect(s.took[0]).toBe(true);
    expect(s.hands[0]).toHaveLength(11);
    expect(s.pozzetti).toHaveLength(1);
    expect(s.turn).toBe(0);
  });

  it('takes the pozzetto when the hand runs out discarding', () => {
    let s = playing({ hands: [[], [c(4, 1)]] });
    s = apply(s, { type: 'draw' });
    s = apply(s, { type: 'discard', card: s.hands[0][0].id });
    expect(s.took[0]).toBe(true);
    expect(s.hands[0]).toHaveLength(11);
    expect(s.turn).toBe(1);
  });

  it('closes only with the pozzetto, a burraco and a natural discard', () => {
    const burracoMeld = meld([c(3), c(4), c(5), c(6), c(7), c(8), c(9)]);
    const base = playing({ phase: 'play', took: [true, false], hands: [[c(10, 2), c(0)], [c(4, 1)]] });
    // No burraco: you can't lay down to stay with one card, nor discard the last one.
    expect(error(base, { type: 'discard', card: base.hands[0][0].id })).toBeNull();
    const one = { ...base, hands: [[c(10, 2)], [c(4, 1)]] };
    expect(error(one, { type: 'discard', card: one.hands[0][0].id })).not.toBeNull();
    const withBurraco = { ...one, melds: [burracoMeld] };
    const closed = apply(withBurraco, { type: 'discard', card: one.hands[0][0].id });
    expect(closed.closedBy).toBe(0);
    expect(closed.phase).toBe('summary');
    // Closing with a wild card isn't allowed.
    const wild = { ...withBurraco, hands: [[c(0)], [c(4, 1)]] };
    expect(error(wild, { type: 'discard', card: wild.hands[0][0].id })).not.toBeNull();
    // Without the pozzetto the last discard takes it instead.
    const noPozzetto = { ...withBurraco, took: [false, false] };
    expect(apply(noPozzetto, { type: 'discard', card: one.hands[0][0].id }).phase).toBe('draw');
  });

  it('keeps a card to discard after the pozzetto', () => {
    const s = playing({ phase: 'play', took: [true, false], hands: [[c(5), c(6), c(7)], [c(4, 1)]] });
    expect(error(s, { type: 'meld', cards: s.hands[0].map((x) => x.id) })).not.toBeNull();
    const two = { ...s, hands: [[c(5), c(6), c(7), c(10, 2)], s.hands[1]] };
    // One card left without a burraco: it couldn't close.
    expect(error(two, { type: 'meld', cards: two.hands[0].slice(0, 3).map((x) => x.id) })).not.toBeNull();
  });

  it('ends the hand when the deck runs out', () => {
    let s = playing({ deck: [c(4), c(5), c(6)] });
    s = apply(s, { type: 'draw' });
    s = apply(s, { type: 'discard', card: s.hands[0][0].id });
    expect(s.phase).toBe('summary');
    expect(s.closedBy).toBeNull();
  });
});

describe('burraco scores', () => {
  it('counts table, burracos, closing, hand and pozzetto', () => {
    const clean = meld([c(3), c(4), c(5), c(6), c(7), c(8), c(9)], 0, 1);
    const dirty = meld([c(9, 1), c(9, 2), c(9, 3), c(9, 0), c(9, 2), c(9, 3), c(0)], 0, 2);
    const small = meld([c(10, 1), c(11, 1), c(12, 1)], 1, 3);
    const [a, b] = burracoScoreHand({
      seats: ['a', 'b'],
      sides: [0, 1],
      melds: [clean, dirty, small],
      hands: [[], [c(1), c(0)]],
      took: [true, false],
      closedBy: 0,
    });
    expect(a).toMatchObject({
      table: 25 + 20 + 60 + 30,
      burracos: 300,
      clean: 1,
      dirty: 1,
      close: 100,
      hand: 0,
      pozzetto: 0,
    });
    expect(a.total).toBe(135 + 300 + 100);
    expect(b).toMatchObject({ table: 30, burracos: 0, close: 0, hand: -45, pozzetto: -100, total: -115 });
  });

  it('counts the hands of both partners for the team', () => {
    const [a] = burracoScoreHand({
      seats: ['a', 'b', 'c', 'd'],
      sides: [0, 1, 0, 1],
      melds: [],
      hands: [[c(5)], [], [c(13)], []],
      took: [true, true],
      closedBy: null,
    });
    expect(a.hand).toBe(-15);
  });

  it('ends the game at the target, and waits between hands', () => {
    const burracoMeld = meld([c(3), c(4), c(5), c(6), c(7), c(8), c(9)]);
    const s = playing({ phase: 'play', took: [true, false], melds: [burracoMeld], hands: [[c(10, 2)], [c(4, 1)]] });
    const summary = apply(s, { type: 'discard', card: s.hands[0][0].id });
    expect(summary.phase).toBe('summary');
    expect(burraco.result(summary)).toBeNull();
    const next = apply(summary, { type: 'next' }, 'b');
    expect(next.round).toBe(2);
    expect(next.turn).toBe(1);
    expect(next.hands[0]).toHaveLength(11);
    const won = apply({ ...s, scores: [1400, 0] }, { type: 'discard', card: s.hands[0][0].id });
    expect(won.phase).toBe('over');
    expect(burraco.result(won)).toEqual({ winners: ['a'] });
  });

  it('refuses a state saved before the 3-player rules', () => {
    const { sides: _, ...old } = playing();
    expect(() => burraco.result(old as BurracoState)).toThrow();
  });

  it('starts the next hand by itself after the summary', () => {
    const s = { ...playing(), phase: 'summary' as const, stepAt: 1000 };
    expect(burraco.deadline!(s)).toBe(1000 + BURRACO_SUMMARY_MS);
    expect(burraco.expire!(s, 1000 + BURRACO_SUMMARY_MS).phase).toBe('draw');
  });
});

describe('burraco time and computer', () => {
  it('plays for a player whose time ran out', () => {
    const s = { ...playing(), timer: 'turn60' as const, turnEnds: 5000 };
    expect(burraco.deadline!(s)).toBe(5000);
    const next = burraco.expire!(s, 5000);
    expect(next.turn).toBe(1);
    expect(next.hands[0]).toHaveLength(5);
  });

  it('hides the other hands', () => {
    const v = burracoView(playing(), 'a');
    expect(v.me).toBe(0);
    expect(v.hand).toHaveLength(5);
    expect(v.handCounts).toEqual([5, 3]);
    expect(JSON.stringify(v)).not.toContain('"deck"');
  });

  it('makes only legal moves', () => {
    const s = playing({ cpu: [true, false], seats: ['cpu1', 'b'] });
    const pick = burracoCpuMove(s, 0);
    expect(burraco.checkMove(s, pick, 'cpu1').ok).toBe(true);
  });

  it('keeps pinelle and jokers rather than discarding them', () => {
    const run = meld([c(5), c(6), c(7)], 0, 4);
    const king = c(13, 1);
    const s = playing({
      cpu: [true, false],
      seats: ['cpu1', 'b'],
      phase: 'play',
      melds: [run],
      hands: [[c(2, 2), king, c(9, 3)], [c(4, 1)]],
      pickedSingle: king.id,
    });
    const pick = burracoCpuMove(s, 0);
    expect(pick).toMatchObject({ type: 'discard' });
    expect(s.hands[0].find((x) => x.id === (pick as { card: number }).card)!.rank).toBe(9);
    // Only the pinella can go: it goes on a meld instead.
    const stuck = { ...s, hands: [[c(2, 2), king], [c(4, 1)]] };
    expect(burracoCpuMove(stuck, 0)).toMatchObject({ type: 'attach', meld: 4 });
  });

  it('takes a single discard only if it can lay it down', () => {
    const s = playing({
      cpu: [true, false],
      seats: ['cpu1', 'b'],
      hands: [[c(5, 1), c(6, 1), c(7, 1), c(12, 3)], [c(4, 1)]],
      discard: [c(13, 2)],
    });
    expect(burracoCpuMove(s, 0)).toEqual({ type: 'draw' });
    const fits = { ...s, discard: [c(8, 1)] };
    expect(burracoCpuMove(fits, 0)).toEqual({ type: 'pickup' });
  });

  it('plays whole games between computer players', () => {
    for (const format of ['1v1', '3', '2v2']) {
      let s = burraco.setup(['a'], { format, target: 'classica' });
      s = { ...s, cpu: s.cpu.map(() => true) };
      let steps = 0;
      while (!burraco.result(s) && steps < 20000) {
        const at = burraco.deadline!(s)!;
        const player = s.seats[s.turn];
        if (s.phase === 'draw' || s.phase === 'play') {
          const move = burracoCpuMove(s, s.turn);
          expect(burraco.checkMove(s, move, player)).toMatchObject({ ok: true });
        }
        s = burraco.expire!(s, at);
        if (s.phase === 'draw' && s.last?.kind === 'deal' && s.seats.length === 3) {
          expect(s.pozzetti.map((p) => p.length)).toEqual(s.allAlone ? [11, 11, 11] : [18, 11]);
        }
        const cards =
          s.hands.flat().length +
          s.deck.length +
          s.discard.length +
          s.pozzetti.flat().length +
          s.melds.flatMap((m) => m.cards).length;
        if (s.phase === 'draw' || s.phase === 'play') expect(cards).toBe(108);
        steps++;
      }
      expect(burraco.result(s)).not.toBeNull();
      expect(Math.max(...s.scores)).toBeGreaterThanOrEqual(1505);
    }
  });
});

describe('burraco in 3', () => {
  /** A hand in 3 in play: a's turn, before drawing. */
  function three(over: Partial<BurracoState> = {}): BurracoState {
    const s = burraco.setup(['a', 'b', 'c'], { format: '3', target: 'classica', timer: 'none' });
    return {
      ...s,
      turn: 0,
      phase: 'play',
      hands: [
        [c(5), c(6), c(7), c(9, 2)],
        [c(4, 1), c(4, 2), c(12, 3)],
        [c(8, 1), c(8, 2), c(13, 3)],
      ],
      deck: Array.from({ length: 20 }, () => c(13, 1)),
      discard: [c(8)],
      ...over,
    };
  }

  it('deals pozzetti of 18 and 11 and starts everyone alone', () => {
    const s = burraco.setup(['a', 'b', 'c'], { format: '3' });
    expect(s.seats).toEqual(['a', 'b', 'c']);
    expect(s.cpu).toEqual([false, false, false]);
    expect(s.pozzetti.map((p) => p.length)).toEqual([18, 11]);
    expect(s.sides).toEqual([0, 1, 2]);
    expect(s.scores).toEqual([0, 0, 0]);
    expect(burraco.setup(['a'], { format: '3' }).cpu).toEqual([false, true, true]);
    expect(() => burraco.setup(['a', 'b', 'c', 'd'], { format: '3' })).toThrow();
  });

  it('leaves alone the first one at the pozzetto and pairs the other two', () => {
    const theirs = meld([c(10, 1), c(11, 1), c(12, 1)], 2, 7);
    const s = three({ melds: [theirs], nextMeld: 8 });
    const next = apply(s, { type: 'meld', cards: s.hands[0].slice(0, 3).map((x) => x.id) });
    expect(next.sides).toEqual([0, 1, 2]);
    expect(next.hands[0]).toHaveLength(1);
    const flying = apply(next, { type: 'discard', card: next.hands[0][0].id });
    expect(flying.hands[0]).toHaveLength(18);
    expect(flying.sides).toEqual([0, 1, 1]);
    expect(flying.took).toEqual([true, false, false]);
    expect(flying.melds.find((m) => m.id === 7)!.team).toBe(1);
    expect(flying.last).toMatchObject({ kind: 'discard', pozzetto: true, alone: true });
    expect(flying.pozzetti.map((p) => p.length)).toEqual([11]);
  });

  it('lets the pair attach to each other and take the 11', () => {
    const s = three({
      turn: 1,
      sides: [0, 1, 1],
      took: [true, false, false],
      pozzetti: [Array.from({ length: 11 }, () => c(6, 3))],
      melds: [meld([c(4, 3), c(4, 0), c(0)], 1, 5)],
    });
    const next = apply(s, { type: 'attach', meld: 5, cards: [s.hands[1][0].id, s.hands[1][1].id] });
    const out = apply(next, { type: 'discard', card: next.hands[1][0].id });
    expect(out.hands[1]).toHaveLength(11);
    expect(out.took).toEqual([true, true, false]);
    expect(out.sides).toEqual([0, 1, 1]);
    // The partner attaches to the same melds; the player alone can't.
    const partner = {
      ...out,
      turn: 2,
      phase: 'play' as const,
      hands: [[c(4, 1), c(9)], out.hands[1], [c(4, 2), c(13, 3), c(12, 3)]],
    };
    expect(error(partner, { type: 'attach', meld: 5, cards: [partner.hands[2][0].id] }, 'c')).toBeNull();
    expect(error({ ...partner, turn: 0 }, { type: 'attach', meld: 5, cards: [partner.hands[0][0].id] }, 'a')).toMatch(
      /squadra/,
    );
  });

  it('gives all the points to the player alone and splits the pair', () => {
    const big = meld([c(3), c(4), c(5), c(6), c(7), c(8), c(9)], 0, 1);
    const pair = meld([c(10, 1), c(11, 1), c(12, 1), c(13, 1)], 1, 2);
    const s = three({
      sides: [0, 1, 1],
      took: [true, true, false],
      melds: [big, pair],
      hands: [[c(10, 2)], [c(5, 3)], []],
      scores: [100, 200, 50],
    });
    const end = apply(s, { type: 'discard', card: s.hands[0][0].id });
    expect(end.phase).toBe('summary');
    const [alone, two] = end.lastHand!;
    expect(alone).toMatchObject({ seats: [0], total: 45 + 200 + 100, each: 345 });
    // Pair: 40 on the table - 5 in hand = 35 → 40 → 20 each.
    expect(two).toMatchObject({ seats: [1, 2], total: 35, each: 20 });
    expect(end.scores).toEqual([445, 220, 70]);
  });

  it('splits a negative score too, and charges every pozzetto not taken', () => {
    const s = three({ sides: [0, 1, 2], took: [false, false, false], melds: [], hands: [[c(1)], [c(5)], [c(13)]] });
    const hands = burracoScoreHand({ ...s, closedBy: null });
    expect(hands.map((h) => h.each)).toEqual([-115, -105, -110]);
    const pair = burracoScoreHand({ ...s, sides: [0, 1, 1], took: [true, false, false], closedBy: null });
    // -5 - 10 - 100 = -115 → -110 → -55 each.
    expect(pair[1]).toMatchObject({ total: -115, each: -55 });
  });

  it('plays three pozzetti of 11, all alone, once someone has 1000 points', () => {
    const s = { ...three(), phase: 'summary' as const, scores: [1000, 300, 200] };
    const next = apply(s, { type: 'next' }, 'a');
    expect(next.allAlone).toBe(true);
    expect(next.pozzetti.map((p) => p.length)).toEqual([11, 11, 11]);
    const taken = takeFirst(next);
    expect(taken.sides).toEqual([0, 1, 2]);
  });

  it('lets a pair win together, and ends the game at 1505 or 2005', () => {
    const big = meld([c(3), c(4), c(5), c(6), c(7), c(8), c(9)], 1, 1);
    const s = three({
      turn: 1,
      sides: [0, 1, 1],
      took: [true, true, false],
      melds: [big],
      hands: [[c(5)], [c(10, 2)], [c(5)]],
      scores: [1000, 1400, 1400],
    });
    const end = apply(s, { type: 'discard', card: s.hands[1][0].id });
    expect(end.phase).toBe('over');
    expect(burraco.result(end)).toEqual({ winners: ['b', 'c'] });
    const long = burraco.setup(['a', 'b', 'c'], { format: '3', target: 'lunga' });
    expect(long.target).toBe(2005);
  });
});

/** The player in turn takes the first pozzetto (as if they ran out of cards). */
function takeFirst(s: BurracoState): BurracoState {
  const seat = s.turn;
  const one = {
    ...s,
    phase: 'play' as const,
    hands: s.hands.map((h, i) => (i === seat ? [c(5, 3), c(6, 3), c(7, 3), c(13, 2)] : h)),
  };
  const next = apply(one, { type: 'meld', cards: one.hands[seat].slice(0, 3).map((x) => x.id) });
  return apply(next, { type: 'discard', card: next.hands[seat][0].id });
}
