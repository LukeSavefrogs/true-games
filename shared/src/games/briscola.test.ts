import { describe, expect, it } from 'vitest';
import {
  briscola,
  briscolaCpuMove,
  briscolaView,
  cardValue,
  newBriscolaDeck,
  teamPoints,
  trickWinner,
  type BriscolaCard,
  type BriscolaRank,
  type BriscolaState,
  type BriscolaSuit,
} from './briscola';

const c = (rank: number, suit: BriscolaSuit): BriscolaCard => ({ suit, rank: rank as BriscolaRank });

const state = (over: Partial<BriscolaState>): BriscolaState => ({
  players: ['a', 'b'],
  hands: [[], []],
  deck: [],
  briscola: c(4, 'swords'),
  table: [],
  turn: 0,
  taken: [[], []],
  lastTrick: null,
  tricks: 0,
  showPoints: false,
  ...over,
});

describe('briscola deck', () => {
  it('has 40 cards worth 120 points', () => {
    const deck = newBriscolaDeck();
    expect(deck).toHaveLength(40);
    expect(deck.reduce((s, card) => s + cardValue(card), 0)).toBe(120);
  });
});

describe('trickWinner', () => {
  it('ranks the ace and the three above the king', () => {
    expect(
      trickWinner(
        [
          { player: 0, card: c(10, 'cups') },
          { player: 1, card: c(3, 'cups') },
        ],
        'swords',
      ),
    ).toBe(1);
    expect(
      trickWinner(
        [
          { player: 0, card: c(3, 'cups') },
          { player: 1, card: c(1, 'cups') },
        ],
        'swords',
      ),
    ).toBe(1);
  });

  it('lets the led suit win over other suits', () => {
    expect(
      trickWinner(
        [
          { player: 0, card: c(2, 'cups') },
          { player: 1, card: c(1, 'coins') },
        ],
        'swords',
      ),
    ).toBe(0);
  });

  it('lets trumps win', () => {
    const plays = [
      { player: 0, card: c(1, 'cups') },
      { player: 1, card: c(2, 'swords') },
      { player: 2, card: c(3, 'cups') },
      { player: 3, card: c(4, 'swords') },
    ];
    expect(trickWinner(plays, 'swords')).toBe(3);
  });
});

describe('briscola rules', () => {
  it('plays only in 2 or 4', () => {
    expect(briscola.checkPlayers!(3)).toMatch(/2 or 4/);
    expect(briscola.checkPlayers!(4)).toBeNull();
    expect(() => briscola.setup(['a', 'b', 'c'])).toThrow();
  });

  it('deals 3 cards each and turns up the trump', () => {
    const s = briscola.setup(['a', 'b', 'c', 'd']);
    expect(s.hands.map((h) => h.length)).toEqual([3, 3, 3, 3]);
    expect(s.deck).toHaveLength(28);
    expect(s.briscola).toBe(s.deck[0]);
  });

  it('rejects cards not in hand', () => {
    const s = state({ hands: [[c(1, 'cups')], [c(2, 'cups')]], deck: [c(5, 'swords')] });
    expect(briscola.checkMove(s, { card: c(2, 'cups') }, 'a')).toEqual({
      ok: false,
      error: "You don't have this card",
    });
    expect(briscola.checkMove(s, { card: c(11, 'cups') }, 'a')).toEqual({ ok: false, error: 'Invalid card' });
    expect(briscola.checkMove(s, { card: c(1, 'cups') }, 'b')).toEqual({ ok: false, error: "It's not your turn" });
    expect(briscola.checkMove(s, { card: c(1, 'cups') }, 'a').ok).toBe(true);
  });

  it('gives the trick to the winner, who draws first', () => {
    let s = state({
      hands: [[c(2, 'cups')], [c(1, 'cups')]],
      deck: [c(4, 'swords'), c(5, 'coins'), c(6, 'coins')],
    });
    s = briscola.applyMove(s, { card: c(2, 'cups') }, 'a');
    expect(s.turn).toBe(1);
    s = briscola.applyMove(s, { card: c(1, 'cups') }, 'b');
    expect(s.turn).toBe(1);
    expect(s.taken[1]).toHaveLength(2);
    expect(s.hands).toEqual([[c(5, 'coins')], [c(6, 'coins')]]);
    expect(s.lastTrick?.winner).toBe(1);
    expect(s.tricks).toBe(1);
  });

  it('needs more than 60 points to win', () => {
    const aces = (['cups', 'coins', 'swords', 'clubs'] as const).map((s) => c(1, s));
    const threes = (['cups', 'coins', 'swords', 'clubs'] as const).map((s) => c(3, s));
    // 44 + 40 = 84 points against 36.
    const rest = newBriscolaDeck().filter((x) => x.rank !== 1 && x.rank !== 3);
    expect(briscola.result(state({ taken: [[...aces, ...threes], rest] }))).toEqual({ winners: ['a'] });
    expect(teamPoints([[...aces, ...threes], rest])).toEqual([84, 36]);
    // 60 each is a draw.
    const sixty = [...aces, c(10, 'cups'), c(10, 'coins'), c(10, 'swords'), c(10, 'clubs')];
    const other = newBriscolaDeck().filter((x) => !sixty.some((y) => y.suit === x.suit && y.rank === x.rank));
    expect(briscola.result(state({ taken: [sixty, other] }))).toEqual({ winners: [] });
  });

  it('counts points by team with 4 players', () => {
    expect(teamPoints([[c(1, 'cups')], [c(3, 'cups')], [c(10, 'cups')], []])).toEqual([15, 10]);
  });

  it('hides hands and, by default, points', () => {
    const s = briscola.setup(['a', 'b']);
    const v = briscolaView(s, 'a');
    expect(v.hand).toEqual(s.hands[0]);
    expect(v.handCounts).toEqual([3, 3]);
    expect(v.deckCount).toBe(34);
    expect(v.points).toBeNull();
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(s.hands[1]));
    expect(briscolaView(s, null).hand).toBeNull();
    expect(briscola.setup(['a', 'b'], { showPoints: true }).showPoints).toBe(true);
    expect(briscolaView({ ...s, showPoints: true }, 'a').points).toEqual([0, 0]);
  });
});

describe('briscola CPU', () => {
  it('takes points with a higher card of the same suit', () => {
    const s = state({
      hands: [[], [c(2, 'coins'), c(1, 'cups'), c(4, 'swords')]],
      table: [{ player: 0, card: c(3, 'cups') }],
      turn: 1,
    });
    expect(briscolaCpuMove(briscolaView(s, 'b'))).toEqual(c(1, 'cups'));
  });

  it('leads with its cheapest card', () => {
    const s = state({ hands: [[c(1, 'cups'), c(2, 'coins'), c(5, 'swords')], []] });
    expect(briscolaCpuMove(briscolaView(s, 'a'))).toEqual(c(2, 'coins'));
  });
});
