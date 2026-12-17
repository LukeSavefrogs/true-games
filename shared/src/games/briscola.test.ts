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
  briscola: c(4, 'spade'),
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
          { player: 0, card: c(10, 'coppe') },
          { player: 1, card: c(3, 'coppe') },
        ],
        'spade',
      ),
    ).toBe(1);
    expect(
      trickWinner(
        [
          { player: 0, card: c(3, 'coppe') },
          { player: 1, card: c(1, 'coppe') },
        ],
        'spade',
      ),
    ).toBe(1);
  });

  it('lets the led suit win over other suits', () => {
    expect(
      trickWinner(
        [
          { player: 0, card: c(2, 'coppe') },
          { player: 1, card: c(1, 'denari') },
        ],
        'spade',
      ),
    ).toBe(0);
  });

  it('lets trumps win', () => {
    const plays = [
      { player: 0, card: c(1, 'coppe') },
      { player: 1, card: c(2, 'spade') },
      { player: 2, card: c(3, 'coppe') },
      { player: 3, card: c(4, 'spade') },
    ];
    expect(trickWinner(plays, 'spade')).toBe(3);
  });
});

describe('briscola rules', () => {
  it('plays only in 2 or 4', () => {
    expect(briscola.checkPlayers!(3)).toMatch(/2 oppure in 4/);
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
    const s = state({ hands: [[c(1, 'coppe')], [c(2, 'coppe')]], deck: [c(5, 'spade')] });
    expect(briscola.checkMove(s, { card: c(2, 'coppe') }, 'a')).toEqual({ ok: false, error: 'Non hai questa carta' });
    expect(briscola.checkMove(s, { card: c(11, 'coppe') }, 'a')).toEqual({ ok: false, error: 'Carta non valida' });
    expect(briscola.checkMove(s, { card: c(1, 'coppe') }, 'b')).toEqual({ ok: false, error: 'Non è il tuo turno' });
    expect(briscola.checkMove(s, { card: c(1, 'coppe') }, 'a').ok).toBe(true);
  });

  it('gives the trick to the winner, who draws first', () => {
    let s = state({
      hands: [[c(2, 'coppe')], [c(1, 'coppe')]],
      deck: [c(4, 'spade'), c(5, 'denari'), c(6, 'denari')],
    });
    s = briscola.applyMove(s, { card: c(2, 'coppe') }, 'a');
    expect(s.turn).toBe(1);
    s = briscola.applyMove(s, { card: c(1, 'coppe') }, 'b');
    expect(s.turn).toBe(1);
    expect(s.taken[1]).toHaveLength(2);
    expect(s.hands).toEqual([[c(5, 'denari')], [c(6, 'denari')]]);
    expect(s.lastTrick?.winner).toBe(1);
    expect(s.tricks).toBe(1);
  });

  it('needs more than 60 points to win', () => {
    const aces = (['coppe', 'denari', 'spade', 'bastoni'] as const).map((s) => c(1, s));
    const threes = (['coppe', 'denari', 'spade', 'bastoni'] as const).map((s) => c(3, s));
    // 44 + 40 = 84 points against 36.
    const rest = newBriscolaDeck().filter((x) => x.rank !== 1 && x.rank !== 3);
    expect(briscola.result(state({ taken: [[...aces, ...threes], rest] }))).toEqual({ winners: ['a'] });
    expect(teamPoints([[...aces, ...threes], rest])).toEqual([84, 36]);
    // 60 each is a draw.
    const sixty = [...aces, c(10, 'coppe'), c(10, 'denari'), c(10, 'spade'), c(10, 'bastoni')];
    const other = newBriscolaDeck().filter((x) => !sixty.some((y) => y.suit === x.suit && y.rank === x.rank));
    expect(briscola.result(state({ taken: [sixty, other] }))).toEqual({ winners: [] });
  });

  it('counts points by team with 4 players', () => {
    expect(teamPoints([[c(1, 'coppe')], [c(3, 'coppe')], [c(10, 'coppe')], []])).toEqual([15, 10]);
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
      hands: [[], [c(2, 'denari'), c(1, 'coppe'), c(4, 'spade')]],
      table: [{ player: 0, card: c(3, 'coppe') }],
      turn: 1,
    });
    expect(briscolaCpuMove(briscolaView(s, 'b'))).toEqual(c(1, 'coppe'));
  });

  it('leads with its cheapest card', () => {
    const s = state({ hands: [[c(1, 'coppe'), c(2, 'denari'), c(5, 'spade')], []] });
    expect(briscolaCpuMove(briscolaView(s, 'a'))).toEqual(c(2, 'denari'));
  });
});
