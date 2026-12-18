import { describe, expect, it } from 'vitest';
import {
  SCOPA_SUITS,
  scopa,
  scopaCaptureOptions,
  scopaCountsAsScopa,
  scopaCpuMove,
  scopaNapola,
  scopaOptions,
  scopaPrimiera,
  scopaScoreRound,
  scopaView,
  scopaWinner,
  type ScopaCard,
  type ScopaState,
  type ScopaSuit,
} from './scopa';

const c = (rank: number, suit: ScopaSuit = 'coppe'): ScopaCard => ({ suit, rank });
const fullDeck = () => SCOPA_SUITS.flatMap((suit) => Array.from({ length: 10 }, (_, i) => c(i + 1, suit)));
const ace = { assoPigliaTutto: true };

const state = (over: Partial<ScopaState>): ScopaState => ({
  players: ['a', 'b'],
  options: scopaOptions(),
  table: [],
  turn: 0,
  scope: [0, 0],
  scores: [0, 0],
  round: 1,
  lastTaker: null,
  last: null,
  summary: null,
  winner: null,
  draw: false,
  deck: [],
  hands: [[], []],
  captures: [[], []],
  ...over,
});

describe('scopaCaptureOptions', () => {
  it('forces the card of equal value', () => {
    const table = [c(3), c(4), c(7, 'spade')];
    expect(scopaCaptureOptions(table, c(7))).toEqual([[c(7, 'spade')]]);
  });

  it('finds every sum', () => {
    const table = [c(1), c(2), c(3), c(4)];
    expect(scopaCaptureOptions(table, c(5))).toEqual([
      [c(1), c(4)],
      [c(2), c(3)],
    ]);
    expect(scopaCaptureOptions(table, c(10))).toEqual([[c(1), c(2), c(3), c(4)]]);
    expect(scopaCaptureOptions(table, c(9, 'spade'))).toEqual([[c(2), c(3), c(4)]]);
  });

  it('returns nothing when no capture is possible', () => {
    expect(scopaCaptureOptions([c(6), c(7)], c(5))).toEqual([]);
  });

  it('lets the ace take everything in the variant', () => {
    expect(scopaCaptureOptions([c(6), c(7)], c(1), ace)).toEqual([[c(6), c(7)]]);
    expect(scopaCaptureOptions([c(6), c(1, 'spade')], c(1), ace)).toEqual([[c(1, 'spade')]]);
    expect(scopaCaptureOptions([], c(1), ace)).toEqual([]);
  });
});

describe('scope', () => {
  it('counts a sweep, but not on the last play', () => {
    expect(scopaCountsAsScopa({}, c(5), [c(5, 'spade')], [], false)).toBe(true);
    expect(scopaCountsAsScopa({}, c(5), [c(5, 'spade')], [c(2)], false)).toBe(false);
    expect(scopaCountsAsScopa({}, c(5), [c(5, 'spade')], [], true)).toBe(false);
  });

  it("counts the ace sweep only with Scopa d'assi", () => {
    expect(scopaCountsAsScopa(ace, c(1), [c(6)], [], false)).toBe(false);
    expect(scopaCountsAsScopa({ ...ace, scopaDAssi: true }, c(1), [c(6)], [], false)).toBe(true);
    // Ace on ace is a normal capture.
    expect(scopaCountsAsScopa(ace, c(1), [c(1, 'spade')], [], false)).toBe(true);
  });
});

describe('scoring', () => {
  it('computes the primiera', () => {
    expect(scopaPrimiera([c(7, 'denari'), c(7, 'coppe'), c(7, 'spade'), c(7, 'bastoni')])).toBe(84);
    expect(scopaPrimiera([c(7, 'denari'), c(6, 'denari'), c(1, 'coppe'), c(10, 'spade'), c(2, 'bastoni')])).toBe(
      21 + 16 + 10 + 12,
    );
    expect(scopaPrimiera([c(7, 'denari'), c(7, 'coppe'), c(7, 'spade')])).toBe(0);
  });

  it('computes the napola', () => {
    const denari = (n: number) => Array.from({ length: n }, (_, i) => c(i + 1, 'denari'));
    expect(scopaNapola(denari(2))).toBe(0);
    expect(scopaNapola(denari(3))).toBe(3);
    expect(scopaNapola([...denari(5), c(7, 'denari')])).toBe(5);
    expect(scopaNapola(denari(10))).toBe(10);
  });

  it('awards carte, denari, settebello and primiera', () => {
    const deck = fullDeck();
    const mine = deck.filter(
      (x) =>
        x.suit === 'denari' ||
        x.suit === 'coppe' ||
        (x.suit === 'spade' && x.rank <= 7) ||
        (x.suit === 'bastoni' && x.rank === 7),
    );
    const theirs = deck.filter((x) => !mine.includes(x));
    const { sides, awards } = scopaScoreRound([mine, theirs], [2, 1]);
    expect(awards).toEqual({ carte: 0, denari: 0, settebello: 0, primiera: 0 });
    expect(sides.map((s) => s.points)).toEqual([6, 1]);
  });

  it('gives nobody the points on a tie', () => {
    const deck = fullDeck();
    const half = deck.filter((x) => x.rank % 2 === 0);
    const other = deck.filter((x) => x.rank % 2 === 1);
    const { awards } = scopaScoreRound([half, other], [0, 0]);
    expect(awards.carte).toBeNull();
    expect(awards.denari).toBeNull();
  });

  it('needs 11 points and a clear lead to win', () => {
    expect(scopaWinner([10, 5])).toBeNull();
    expect(scopaWinner([11, 9])).toBe(0);
    expect(scopaWinner([12, 12])).toBeNull();
    expect(scopaWinner([12, 13])).toBe(1);
  });
});

describe('scopa rules', () => {
  it('plays only in 2 or 4', () => {
    expect(scopa.checkPlayers!(3)).not.toBeNull();
    expect(scopa.checkPlayers!(2)).toBeNull();
    const s = scopa.setup(['a', 'b', 'c', 'd']);
    expect(s.hands.map((h) => h.length)).toEqual([3, 3, 3, 3]);
    expect(s.table).toHaveLength(4);
    expect(s.deck).toHaveLength(24);
  });

  it('checks captures', () => {
    const s = state({ hands: [[c(5), c(9)], []], table: [c(2), c(3), c(5, 'spade')] });
    expect(scopa.checkMove(s, { card: c(5), take: [] }, 'a')).toEqual({
      ok: false,
      error: 'Con questa carta devi prendere',
    });
    expect(scopa.checkMove(s, { card: c(5), take: [c(2), c(3)] }, 'a')).toEqual({
      ok: false,
      error: 'Devi prendere la carta di pari valore',
    });
    expect(scopa.checkMove(s, { card: c(9), take: [c(2), c(3)] }, 'a')).toEqual({
      ok: false,
      error: 'Presa non valida',
    });
    expect(scopa.checkMove(s, { card: c(5), take: [c(5, 'spade'), c(5, 'spade')] }, 'a')).toEqual({
      ok: false,
      error: 'Presa non valida',
    });
    expect(scopa.checkMove(s, { card: c(4), take: [] }, 'a')).toEqual({ ok: false, error: 'Non hai questa carta' });
    expect(scopa.checkMove(s, { card: c(5), take: [c(5, 'spade')] }, 'a').ok).toBe(true);
    expect(scopa.checkMove(s, { card: c(9), take: [] }, 'a').ok).toBe(true);
  });

  it('allows dropping a card with Presa facoltativa', () => {
    const s = state({ options: scopaOptions({ presaFacoltativa: true }), hands: [[c(5)], []], table: [c(5, 'spade')] });
    expect(scopa.checkMove(s, { card: c(5), take: [] }, 'a').ok).toBe(true);
  });

  it('records a scopa', () => {
    const s = state({ hands: [[c(5), c(9)], [c(1)]], table: [c(2), c(3)] });
    const next = scopa.applyMove(s, { card: c(5), take: [c(2), c(3)] }, 'a');
    expect(next.scope).toEqual([1, 0]);
    expect(next.captures[0]).toHaveLength(3);
    expect(next.table).toEqual([]);
    expect(next.last?.scopa).toBe(true);
    expect(next.lastTaker).toBe(0);
  });

  it('gives the table to the last taker and scores the hand', () => {
    const s = state({
      hands: [[], [c(9, 'spade')]],
      table: [c(3, 'spade')],
      turn: 1,
      lastTaker: 0,
      captures: [[c(7, 'denari')], []],
    });
    const next = scopa.applyMove(s, { card: c(9, 'spade'), take: [] }, 'b');
    expect(next.summary?.round).toBe(1);
    expect(next.summary?.awards.settebello).toBe(0);
    expect(next.scores).toEqual([1, 0]);
    // The next hand starts, dealt by the next player.
    expect(next.round).toBe(2);
    expect(next.turn).toBe(1);
    expect(next.captures).toEqual([[], []]);
    expect(next.table).toHaveLength(4);
  });

  it('ends the game at 11', () => {
    const s = state({ hands: [[c(2)], []], table: [c(2, 'spade')], scores: [10, 3], captures: [[c(7, 'denari')], []] });
    const next = scopa.applyMove(s, { card: c(2), take: [c(2, 'spade')] }, 'a');
    expect(next.winner).toBe(0);
    expect(scopa.result(next)).toEqual({ winners: ['a'] });
    expect(scopa.currentPlayer(next)).toBeNull();
  });

  // Last card of the hand: 'a' captures and gets the settebello (1 point to 0).
  const lastHand = (over: Partial<ScopaState>) =>
    state({ hands: [[c(2)], []], table: [c(2, 'spade')], captures: [[c(7, 'denari')], []], ...over });
  const play = (s: ScopaState) => scopa.applyMove(s, { card: c(2), take: [c(2, 'spade')] }, 'a');
  // Last card of the hand with nothing captured: 0 points each.
  const tiedHand = (over: Partial<ScopaState>) => state({ hands: [[c(2)], []], ...over });
  const playTied = (s: ScopaState) => scopa.applyMove(s, { card: c(2), take: [] }, 'a');

  it('ends a single-hand game after one hand', () => {
    const next = play(lastHand({ options: scopaOptions({ mode: 'single' }) }));
    expect(next.winner).toBe(0);
    expect(scopa.result(next)).toEqual({ winners: ['a'] });
  });

  it('ends a tied single-hand game in a draw', () => {
    const next = playTied(tiedHand({ options: scopaOptions({ mode: 'single' }) }));
    expect(next.draw).toBe(true);
    expect(next.winner).toBeNull();
    expect(scopa.result(next)).toEqual({ winners: [] });
    expect(scopa.currentPlayer(next)).toBeNull();
    expect(scopa.checkMove(next, { card: c(2), take: [] }, 'b').ok).toBe(false);
  });

  it('counts the hands won in a best of 3', () => {
    const bo3 = scopaOptions({ mode: 'best3' });
    const next = play(lastHand({ options: bo3, match: { wins: [0, 0], hands: [] } }));
    expect(next.winner).toBeNull();
    expect(next.match?.wins).toEqual([1, 0]);
    expect(next.summary?.handWinner).toBe(0);
    expect(next.round).toBe(2);
    const won = play(lastHand({ options: bo3, match: { wins: [1, 1], hands: [] }, round: 3 }));
    expect(won.winner).toBe(0);
    expect(won.summary?.handsWon).toEqual([2, 1]);
  });

  it('voids a tied hand in a best of 3', () => {
    const next = playTied(
      tiedHand({ options: scopaOptions({ mode: 'best3' }), match: { wins: [1, 1], hands: [] }, round: 3 }),
    );
    expect(next.winner).toBeNull();
    expect(next.draw).toBe(false);
    expect(next.match?.wins).toEqual([1, 1]);
    expect(next.summary?.handWinner).toBeNull();
    expect(next.round).toBe(4);
  });

  it('ignores the score to 11 outside the classic mode', () => {
    const next = play(
      lastHand({ options: scopaOptions({ mode: 'best3' }), match: { wins: [0, 0], hands: [] }, scores: [10, 3] }),
    );
    expect(next.winner).toBeNull();
    expect(next.scores).toEqual([11, 3]);
  });

  it('starts a best of 3 with no hands won', () => {
    expect(scopa.setup(['a', 'b'], { mode: 'best3' }).match).toEqual({ wins: [0, 0], hands: [] });
    expect(scopa.setup(['a', 'b'], { mode: 'single' }).match).toBeUndefined();
    expect(scopa.setup(['a', 'b']).match).toBeUndefined();
  });

  it('falls back to the classic mode with an unknown mode', () => {
    expect(scopaOptions({ mode: 'bestOf5' }).mode).toBe('target');
  });

  it('gives the win to the whole team', () => {
    const s = state({ players: ['a', 'b', 'c', 'd'], hands: [[], [], [], []], winner: 1 });
    expect(scopa.result(s)).toEqual({ winners: ['b', 'd'] });
  });

  it('hides hands and the deck in the views', () => {
    const s = scopa.setup(['a', 'b']);
    const v = scopaView(s, 'b');
    expect(v.hand).toEqual(s.hands[1]);
    expect(v.seat).toBe(1);
    expect(v.deckCount).toBe(30);
    expect(v).not.toHaveProperty('deck');
    expect(v).not.toHaveProperty('hands');
    expect(scopaView(s, null).hand).toBeNull();
  });
});

describe('scopa CPU', () => {
  it('goes for the scopa', () => {
    const s = state({
      hands: [[], [c(5), c(4, 'spade')]],
      table: [c(1, 'spade'), c(3, 'denari')],
      turn: 1,
      deck: [c(10)],
    });
    expect(scopaCpuMove(scopaView(s, 'b'))).toEqual({ card: c(4, 'spade'), take: [c(1, 'spade'), c(3, 'denari')] });
  });

  it('takes the settebello', () => {
    const s = state({
      hands: [[c(7), c(2)], []],
      table: [c(7, 'denari'), c(2, 'spade'), c(10)],
      deck: [c(10, 'spade')],
    });
    expect(scopaCpuMove(scopaView(s, 'a'))).toEqual({ card: c(7), take: [c(7, 'denari')] });
  });
});
