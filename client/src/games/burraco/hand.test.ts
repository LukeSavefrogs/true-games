import type { BurracoCard } from '@veroplay/shared';
import { describe, expect, it } from 'vitest';
import { arrangeHand, moveCards } from './hand';

const card = (id: number, rank: number): BurracoCard => ({ id, rank, suit: 0 });
const byRank = (a: BurracoCard, b: BurracoCard) => a.rank - b.rank;

describe('arrangeHand', () => {
  const cards = [card(1, 9), card(2, 3), card(3, 5)];
  it('sorts when there is no custom order', () => {
    expect(arrangeHand(cards, null, byRank).map((c) => c.id)).toEqual([2, 3, 1]);
  });
  it('keeps the custom order and appends new cards sorted', () => {
    const more = [...cards, card(4, 1), card(5, 2)];
    expect(arrangeHand(more, [1, 3, 2], byRank).map((c) => c.id)).toEqual([1, 3, 2, 4, 5]);
  });
  it('drops cards no longer in hand', () => {
    expect(arrangeHand(cards.slice(1), [1, 3, 2], byRank).map((c) => c.id)).toEqual([3, 2]);
  });
});

describe('moveCards', () => {
  it('moves one card before another', () => {
    expect(moveCards([1, 2, 3, 4], [4], 2)).toEqual([1, 4, 2, 3]);
    expect(moveCards([1, 2, 3, 4], [1], 4)).toEqual([2, 3, 1, 4]);
  });
  it('moves to the end', () => {
    expect(moveCards([1, 2, 3], [1], null)).toEqual([2, 3, 1]);
  });
  it('moves a group keeping its order', () => {
    expect(moveCards([1, 2, 3, 4, 5], [4, 2], 1)).toEqual([2, 4, 1, 3, 5]);
  });
  it('dropping before a moving card puts the group at the end', () => {
    expect(moveCards([1, 2, 3], [2], 2)).toEqual([1, 3, 2]);
  });
});
