import { describe, expect, it, vi } from 'vitest';
import { seededRng } from '../random';
import {
  comboPoints,
  cribbage,
  CRIBBAGE_OPTIONS,
  CRIBBAGE_PAUSE_MS,
  CRIBBAGE_TURN_SECONDS,
  cribbageCount,
  cribbageCpuMove,
  cribbageDeck,
  cribbageHand,
  cribbagePegging,
  cribbageView,
  type CribbageCard,
  type CribbageState,
} from './cribbage';

const RANKS: Record<string, number> = { A: 1, T: 10, J: 11, Q: 12, K: 13 };
/** "5h Jd" → cards. */
const cards = (text: string): CribbageCard[] =>
  text.split(' ').map((t) => {
    const rank = RANKS[t[0]] ?? Number(t[0]);
    return cribbageDeck().find((c) => c.rank === rank && c.suit === 'hdsc'.indexOf(t[1]))!;
  });
const card = (text: string) => cards(text)[0];
const handPoints = (hand: string, starter: string, crib = false) =>
  comboPoints(cribbageHand(cards(hand), card(starter), crib));
const pegs = (pile: string) => comboPoints(cribbagePegging(cards(pile)));

/** A game in the pegging, with these hands (the first player leads) and crib. */
function playing(a: string, b: string, more: Partial<CribbageState> = {}): CribbageState {
  const s = cribbage.setup(['a', 'b'], {});
  return {
    ...s,
    phase: 'play',
    turn: 0,
    starter: card('2c'),
    hands: [cards(a), cards(b)],
    crib: cards('Kc Qc 9c 7c'),
    ...more,
  };
}
function play(s: CribbageState, ...moves: string[]): CribbageState {
  return moves.reduce((at, text) => {
    const player = cribbage.currentPlayer(at)!;
    const check = cribbage.checkMove(at, { type: 'play', card: card(text).id }, player);
    if (!check.ok) throw new Error(`${text}: ${check.error}`);
    return cribbage.applyMove(at, check.move, player);
  }, s);
}

describe('counting a hand', () => {
  it.each([
    ['the perfect hand', '5h 5d 5s Jc', '5c', 29],
    ['four fives and a figure', '5h 5d 5s 5c', 'Jh', 28],
    ['a double run with fifteens', '7h 8d 8s 9c', 'Kh', 12],
    ['a double double run', '4h 5d 5s 6c', '6h', 24],
    ['a triple run', '3h 3d 3s 4c', '5h', 21],
    ['a run of five', '2h 3d 4s 5c', '6h', 9],
    ['a run does not go around the king', 'Qh Kd As 2c', '9h', 0],
    ['nothing', '2h 4d 6s 8c', 'Th', 0],
    ['three of a kind', '9h 9d 9s 2c', 'Kh', 6],
    ['his nobs', '2h 4d 6s Jc', '8c', 1],
  ])('%s', (_, hand, starter, points) => expect(handPoints(hand, starter)).toBe(points));

  it('a flush needs the starter in the crib, but not in a hand', () => {
    expect(handPoints('2h 4h 6h 8h', 'Tc')).toBe(4);
    expect(handPoints('2h 4h 6h 8h', 'Th')).toBe(5);
    expect(handPoints('2h 4h 6h 8h', 'Tc', true)).toBe(0);
    expect(handPoints('2h 4h 6h 8h', 'Th', true)).toBe(5);
    // Three in the hand and the starter are not a flush.
    expect(handPoints('2h 4h 6h 8c', 'Th')).toBe(0);
  });

  it('never gives the impossible scores', () => {
    for (let i = 0; i < 3000; i++) {
      const five = cribbageDeck()
        .sort(() => Math.random() - 0.5)
        .slice(0, 5);
      const points = comboPoints(cribbageHand(five.slice(0, 4), five[4]));
      expect(points).toBeLessThanOrEqual(29);
      expect([19, 25, 26, 27]).not.toContain(points);
    }
  });
});

describe('pegging', () => {
  it.each([
    ['fifteen', '7h 8d', 2],
    ['thirty-one', 'Kh Qd Ac Js', 2],
    ['twenty-nine', 'Kh Qd 9s', 0],
    ['a pair', '4h 4d', 2],
    ['three of a kind', '4h 4d 4s', 6],
    ['four of a kind', '4h 4d 4s 4c', 12],
    ['three fives', '5h 5d 5s', 8],
    ['a pair broken by a card', '4h 9d 4s', 0],
    ['figures of different ranks', 'Jh Qd', 0],
    ['a run in any order', '4h 6d 5s', 5],
    ['a longer run', '2h 4d 3s 5c', 4],
    ['the run is made by the last cards', '9h 2d 4s 3c', 3],
    ['a pair stops a run', '3h 4d 5s 5c', 2],
    ['a run after a double', '3h 3d 4s 5c', 5],
  ])('%s', (_, pile, points) => expect(pegs(pile)).toBe(points));
});

describe('playing', () => {
  it('both choose 2 cards at once, then the starter is cut', () => {
    let s = cribbage.setup(['a', 'b'], {});
    expect(cribbage.currentPlayer(s)).toBeNull();
    for (const p of ['b', 'a']) {
      const ids = s.hands[s.players.indexOf(p)].slice(0, 2).map((c) => c.id);
      expect(cribbage.checkMove(s, { type: 'discard', cards: [ids[0], ids[0]] }, p).ok).toBe(false);
      const check = cribbage.checkMove(s, { type: 'discard', cards: ids }, p);
      if (!check.ok) throw new Error(check.error);
      s = cribbage.applyMove(s, check.move, p);
      if (p === 'b') expect(cribbage.checkMove(s, check.move, p).ok).toBe(false);
    }
    expect(s.crib).toHaveLength(4);
    expect(s.starter).not.toBeNull();
    // The dealer is the second player: the first one leads.
    expect(cribbage.currentPlayer(s)).toBe('a');
  });

  it('a Jack as the starter gives 2 points to the dealer, even to win', () => {
    const jack = (scores: number[]) => {
      let s = { ...cribbage.setup(['a', 'b'], { target: '61' }), scores };
      const deck = cribbageDeck();
      s = { ...s, hands: [deck.slice(0, 6), deck.slice(13, 19)], deck: cards('2c Jc') };
      for (const [i, p] of ['a', 'b'].entries())
        s = cribbage.applyMove(s, { type: 'discard', cards: s.hands[i].slice(0, 2).map((c) => c.id) }, p);
      return s;
    };
    expect(jack([0, 0])).toMatchObject({ scores: [0, 2], phase: 'play', events: [{ kind: 'heels', seat: 1 }] });
    expect(cribbage.result(jack([0, 59]))).toEqual({ winners: ['b'] });
  });

  it('refuses a card over 31 or already played', () => {
    const s = play(playing('Kh Qh 9h 2h', 'Kd Qd 9d 3d'), 'Kh', 'Qd', '9h');
    expect(cribbageCount(s)).toBe(29);
    // The other one says "go" and the first player adds the 2.
    expect(s.events.map((e) => e.kind)).toEqual(['play', 'go']);
    expect(cribbage.currentPlayer(s)).toBe('a');
    expect(cribbage.checkMove(s, { type: 'play', card: card('Qh').id }, 'a').ok).toBe(false);
    expect(cribbage.checkMove(s, { type: 'play', card: card('Kh').id }, 'a').ok).toBe(false);
    expect(cribbage.checkMove(s, { type: 'play', card: card('3d').id }, 'b').ok).toBe(false);
  });

  it('31 is worth 2 and no point for the last card', () => {
    const s = play(playing('Kh Qh 9h 2h', 'Kd Qd 9d 3d'), 'Kh', 'Qd', '9h', '2h');
    expect(s.scores).toEqual([2, 0]);
    expect(s.closed).toBe(true);
    expect(cribbageCount(s)).toBe(0);
    expect(cribbage.currentPlayer(s)).toBe('b');
  });

  it('the last card before 31 is worth 1, and the other one starts again', () => {
    const s = play(playing('Kh Qh 9h 7h', 'Kd Jd 8d 4d'), 'Kh', 'Jd', '9h');
    expect(s.scores).toEqual([1, 0]);
    expect(s.events.map((e) => e.kind)).toEqual(['play', 'go', 'last']);
    expect(cribbage.currentPlayer(s)).toBe('b');
    // The new pile doesn't make combinations with the old one.
    const next = play(s, '8d');
    expect(next.pile).toHaveLength(1);
    expect(next.played).toHaveLength(3);
  });

  it('who has no cards left does not say "go"', () => {
    const s = play(playing('2h', 'Kd Qd Jd 3d'), '2h', 'Kd');
    expect(s.events.map((e) => e.kind)).toEqual(['play']);
    expect(cribbage.currentPlayer(s)).toBe('b');
  });

  it('after the last card, counts the hands in order and deals again', () => {
    let s = play(playing('7h', '8d'), '7h', '8d');
    // Fifteen for 2, then the last card.
    expect(s.scores).toEqual([0, 3]);
    expect(s.phase).toBe('pause');
    expect(cribbage.deadline!(s)).toBeLessThanOrEqual(Date.now() + CRIBBAGE_PAUSE_MS);
    s = { ...s, hands: [cards('5h 5d 5s Jc'), cards('2h 4d 6s 8c')], starter: card('5c') };
    s = cribbage.expire!(s, s.deadline!);
    expect(s).toMatchObject({ phase: 'show', scores: [29, 3], counts: [{ seat: 0, crib: false, points: 29 }] });
    const ready = (p: string) => (s = cribbage.applyMove(s, { type: 'ready' }, p));
    ready('a');
    expect(s.counts).toHaveLength(1);
    expect(cribbage.checkMove(s, { type: 'ready' }, 'a').ok).toBe(false);
    ready('b');
    expect(s.counts.at(-1)).toMatchObject({ seat: 1, crib: false });
    s = cribbage.expire!(s, s.deadline!);
    expect(s.counts.at(-1)).toMatchObject({ seat: 1, crib: true });
    ready('b');
    ready('a');
    expect(s).toMatchObject({ phase: 'discard', round: 2, dealer: 0, counts: [] });
    expect(s.hands.map((h) => h.length)).toEqual([6, 6]);
  });

  it('the first to the target wins at once, before the dealer counts', () => {
    const s = play(playing('7h', '8d', { scores: [100, 117] }), '7h', '8d');
    const shown = cribbage.expire!(
      { ...s, hands: [cards('5h 5d 5s Jc'), cards('5h 5d 5s Jc')], starter: card('5c') },
      s.deadline!,
    );
    expect(shown.scores).toEqual([121, 120]);
    expect(shown.counts).toHaveLength(1);
    expect(cribbage.result(shown)).toEqual({ winners: ['a'] });
    expect(cribbage.deadline!(shown)).toBeNull();
  });

  it('plays by itself when the time runs out', () => {
    let s = cribbage.setup(['a', 'b'], { timer: '15' });
    expect(cribbage.expire!(s, s.deadline! - 1)).toBe(s);
    s = cribbage.expire!(s, s.deadline!);
    expect(s.phase).toBe('play');
    s = cribbage.expire!(s, s.deadline!);
    expect(s.pile).toHaveLength(1);
    expect(s.events[0]).toMatchObject({ kind: 'play', auto: true });
  });
});

it('shows each player only what they can know', () => {
  const s = cribbage.setup(['a', 'b'], {});
  const known = (viewer: string | null) => JSON.stringify(cribbageView(s, viewer));
  const secret = (c: CribbageCard) => `"id":${c.id},`;
  for (const c of [...s.hands[1], ...s.deck]) expect(known('a')).not.toContain(secret(c));
  for (const c of s.hands.flat()) expect(known(null)).not.toContain(secret(c));
  const t = playing('7h 8h', '9d Td');
  for (const c of [...t.crib, ...t.hands[1]]) expect(JSON.stringify(cribbageView(t, 'a'))).not.toContain(secret(c));
});

it('the hard CPU beats the easy one', () => {
  // Always the same games.
  vi.spyOn(Math, 'random').mockImplementation(seededRng(37));
  let won = 0;
  for (let g = 0; g < 20; g++) {
    let s = cribbage.setup(['hard', 'easy'], { target: '61' });
    while (!cribbage.result(s)) {
      const p =
        cribbage.currentPlayer(s) ?? (s.phase === 'discard' ? s.players.find((_, i) => s.hands[i].length > 4) : null);
      s = p
        ? cribbage.applyMove(s, cribbageCpuMove(cribbageView(s, p), p as 'hard' | 'easy'), p)
        : cribbage.expire!(s, s.deadline!);
    }
    if (s.winner === 0) won++;
  }
  vi.restoreAllMocks();
  expect(won).toBeGreaterThan(12);
});

it('the labels say the real seconds', () => {
  const timer = CRIBBAGE_OPTIONS.find((o) => o.id === 'timer')!.choices;
  for (const [value, seconds] of Object.entries(CRIBBAGE_TURN_SECONDS))
    expect(timer.find((c) => c.value === value)!.label).toContain(`${seconds} seconds`);
});
