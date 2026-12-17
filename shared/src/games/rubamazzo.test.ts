import { describe, expect, it } from 'vitest';
import {
  RUBAMAZZO_DEFAULT_RULES,
  cardRank,
  cardSuit,
  hasTriple,
  rubamazzo,
  rubamazzoCpuMove,
  rubamazzoOptions,
  rubamazzoViewWinners,
  type RubamazzoBoard,
  type RubamazzoRules,
  type RubamazzoState,
  type RubamazzoView,
} from './rubamazzo';

/** Card from rank (1-10) and suit index (0 denari, 1 coppe, 2 spade, 3 bastoni). */
const card = (rank: number, suit = 0) => suit * 10 + rank - 1;

const board = (
  over: Partial<Omit<RubamazzoBoard, 'rules'>> & { rules?: Partial<RubamazzoRules> } = {},
): RubamazzoBoard => ({
  table: [],
  tops: [null, null],
  turn: 0,
  ...over,
  rules: { ...RUBAMAZZO_DEFAULT_RULES, ...over.rules },
});

const state = (over: Partial<RubamazzoState>): RubamazzoState => ({
  players: ['a', 'b'],
  rules: RUBAMAZZO_DEFAULT_RULES,
  hands: [[], []],
  deck: [],
  table: [],
  piles: [[], []],
  turn: 0,
  last: null,
  moves: 0,
  ...over,
});

describe('rubamazzo cards', () => {
  it('encodes rank and suit', () => {
    expect(cardRank(0)).toBe(1);
    expect(cardSuit(0)).toBe('denari');
    expect(cardRank(15)).toBe(6);
    expect(cardSuit(15)).toBe('coppe');
    expect(cardRank(39)).toBe(10);
    expect(cardSuit(39)).toBe('bastoni');
  });

  it('finds triples', () => {
    expect(hasTriple([card(5, 0), card(5, 1), card(5, 2), card(1)])).toBe(true);
    expect(hasTriple([card(5, 0), card(5, 1), card(6, 2), card(1)])).toBe(false);
  });
});

describe('rubamazzoOptions', () => {
  it('forces a steal over a capture', () => {
    const b = board({ table: [card(5, 1)], tops: [null, card(5, 2)] });
    expect(rubamazzoOptions(b, card(5))).toEqual([{ card: card(5), action: 'steal', from: 1 }]);
  });

  it('forces a capture when possible', () => {
    const b = board({ table: [card(5, 1), card(7)] });
    expect(rubamazzoOptions(b, card(5))).toEqual([{ card: card(5), action: 'take', target: card(5, 1) }]);
  });

  it('drops the card when nothing matches', () => {
    expect(rubamazzoOptions(board({ table: [card(7)] }), card(5))).toEqual([{ card: card(5), action: 'drop' }]);
  });

  it('never steals from oneself', () => {
    expect(rubamazzoOptions(board({ tops: [card(5, 1), null] }), card(5))).toEqual([{ card: card(5), action: 'drop' }]);
  });

  it('relaxes the obligations with the variants', () => {
    const b = board({
      table: [card(5, 1)],
      tops: [card(5, 3), card(5, 2)],
      rules: { mustSteal: false, mustTake: false, ownPile: true },
    });
    expect(rubamazzoOptions(b, card(5)).map((o) => o.action)).toEqual(['steal', 'own', 'take', 'drop']);
  });
});

describe('rubamazzo rules', () => {
  it('deals 4 on the table and 3 each', () => {
    const s = rubamazzo.setup(['a', 'b', 'c']);
    expect(s.table).toHaveLength(4);
    expect(s.hands.map((h) => h.length)).toEqual([3, 3, 3]);
    expect(s.deck).toHaveLength(40 - 4 - 9);
    expect(new Set([...s.table, ...s.deck, ...s.hands.flat()]).size).toBe(40);
  });

  it('redeals tables with three of a kind in the variant', () => {
    for (let i = 0; i < 50; i++) {
      expect(hasTriple(rubamazzo.setup(['a', 'b'], { redealTable: true }).table)).toBe(false);
    }
  });

  it('explains invalid moves', () => {
    const s = state({ hands: [[card(5), card(2)], [card(9)]], table: [card(5, 1)], piles: [[], [card(2, 3)]] });
    expect(rubamazzo.checkMove(s, { card: card(9), action: 'drop' }, 'a')).toEqual({
      ok: false,
      error: 'Non hai questa carta',
    });
    expect(rubamazzo.checkMove(s, { card: card(5), action: 'drop' }, 'a')).toEqual({
      ok: false,
      error: 'Con questa carta devi prendere',
    });
    expect(rubamazzo.checkMove(s, { card: card(2), action: 'drop' }, 'a')).toEqual({
      ok: false,
      error: 'Con questa carta devi rubare un mazzetto',
    });
    expect(rubamazzo.checkMove(s, { card: card(5), action: 'take', target: card(5, 1) }, 'b')).toEqual({
      ok: false,
      error: 'Non è il tuo turno',
    });
  });

  it('steals the whole pile', () => {
    const s = state({
      hands: [[card(2)], [card(9)]],
      deck: [card(1), card(3)],
      piles: [[card(7)], [card(4, 3), card(2, 3)]],
    });
    const next = rubamazzo.applyMove(s, { card: card(2), action: 'steal', from: 1 }, 'a');
    expect(next.piles).toEqual([[card(7), card(4, 3), card(2, 3), card(2)], []]);
    expect(next.last).toMatchObject({ action: 'steal', from: 1, count: 3 });
    expect(next.turn).toBe(1);
  });

  it('deals again when the hands are empty', () => {
    const s = state({ hands: [[], [card(9)]], deck: [card(1), card(3), card(4), card(6), card(7), card(8)], turn: 1 });
    const next = rubamazzo.applyMove(s, { card: card(9), action: 'drop' }, 'b');
    expect(next.table).toEqual([card(9)]);
    expect(next.hands).toEqual([
      [card(1), card(3), card(4)],
      [card(6), card(7), card(8)],
    ]);
    expect(next.deck).toEqual([]);
  });

  it('gives the win to the biggest pile, and none on a full tie', () => {
    expect(rubamazzo.result(state({ piles: [[1, 2], [3]] }))).toEqual({ winners: ['a'] });
    expect(
      rubamazzo.result(state({ players: ['a', 'b', 'c'], hands: [[], [], []], piles: [[1, 2], [3, 4], [5]] })),
    ).toEqual({ winners: ['a', 'b'] });
    expect(rubamazzo.result(state({ piles: [[1], [3]] }))).toEqual({ winners: [] });
    expect(rubamazzo.result(state({ hands: [[1], []] }))).toBeNull();
  });

  it('hides hands and piles in the views', () => {
    const s = state({ hands: [[card(1)], [card(2)]], piles: [[card(3), card(4)], []] });
    const v = rubamazzo.playerView!(s, 'a') as RubamazzoView;
    expect(v.hand).toEqual([card(1)]);
    expect(v.handCounts).toEqual([1, 1]);
    expect(v.piles).toEqual([
      { count: 2, top: card(4) },
      { count: 0, top: null },
    ]);
    expect((rubamazzo.playerView!(s, null) as RubamazzoView).hand).toBeNull();
    expect(rubamazzoViewWinners(v)).toBeNull();
  });
});

describe('rubamazzo CPU', () => {
  it('steals the biggest pile', () => {
    const s = state({
      players: ['a', 'b', 'c'],
      hands: [[card(5), card(6)], [], []],
      table: [card(6, 1)],
      piles: [[], [card(1), card(5, 1)], [card(2), card(3), card(4), card(5, 2)]],
    });
    expect(rubamazzoCpuMove(rubamazzo.playerView!(s, 'a') as RubamazzoView)).toEqual({
      card: card(5),
      action: 'steal',
      from: 2,
    });
  });
});
