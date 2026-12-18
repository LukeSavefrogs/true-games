import { describe, expect, it } from 'vitest';
import {
  kaboo,
  KABOO_AVERAGE,
  KABOO_DEAL_MS,
  KABOO_TURN_GAP_MS,
  KABOO_OPTIONS,
  KABOO_PEEK_SECONDS,
  KABOO_SCORE_SECONDS,
  kabooCpuLook,
  kabooCpuMove,
  kabooCpuSnap,
  kabooDeck,
  kabooPower,
  kabooValue,
  kabooView,
  type KabooCard,
  type KabooMove,
  type KabooState,
} from './kaboo';

let nextId = 1000;
const c = (rank: number, suit: number | null = 2): KabooCard => ({
  id: nextId++,
  rank,
  suit: rank === 0 ? null : suit,
});

/** A hand in play: a's cards are 1–4, b's 10–13 (black), c's 5 each. */
function playing(over: Partial<KabooState> = {}): KabooState {
  const s = kaboo.setup(['a', 'b', 'c']);
  return {
    ...s,
    phase: 'play',
    deadline: null,
    slots: [
      [c(1), c(2), c(3), c(4)],
      [c(10), c(11), c(12), c(13)],
      [c(5), c(5, 0), c(5, 1), c(5, 3)],
    ],
    deck: Array.from({ length: 20 }, () => c(6)),
    discard: [c(9)],
    known: [[], [], []],
    ...over,
  };
}

const apply = (s: KabooState, move: KabooMove, player = s.players[s.turn]) => {
  const check = kaboo.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return kaboo.applyMove(s, check.move, player);
};

const error = (s: KabooState, move: unknown, player: string) => {
  const check = kaboo.checkMove(s, move, player);
  return check.ok ? null : check.error;
};

describe('kaboo cards', () => {
  it('has 52 cards and 2 jokers', () => {
    const deck = kabooDeck();
    expect(deck).toHaveLength(54);
    expect(new Set(deck.map((x) => x.id)).size).toBe(54);
    expect(deck.filter((x) => x.rank === 0)).toHaveLength(2);
  });

  it('values: joker -1, red king 0, ace 1, numbers, faces and black king 10', () => {
    expect(kabooValue(c(0))).toBe(-1);
    expect(kabooValue(c(13, 0))).toBe(0);
    expect(kabooValue(c(13, 1))).toBe(0);
    expect(kabooValue(c(13, 2))).toBe(10);
    expect(kabooValue(c(13, 3))).toBe(10);
    expect(kabooValue(c(1))).toBe(1);
    expect(kabooValue(c(7))).toBe(7);
    expect(kabooValue(c(10))).toBe(10);
    expect(kabooValue(c(11))).toBe(10);
    expect(kabooValue(c(12))).toBe(10);
    expect(KABOO_AVERAGE).toBeCloseTo(318 / 54);
  });

  it('powers: 7–8 own card, 9–10 opponent card, J–Q swap', () => {
    expect([7, 8, 9, 10, 11, 12].map((r) => kabooPower(c(r)))).toEqual([
      'own',
      'own',
      'other',
      'other',
      'swap',
      'swap',
    ]);
    expect([0, 1, 6, 13].map((r) => kabooPower(c(r)))).toEqual([null, null, null, null]);
  });

  it('the option labels match the time limits', () => {
    const timer = KABOO_OPTIONS.find((o) => o.id === 'timer')!;
    expect(timer.choices!.map((x) => x.value)).toEqual(['none', '15', '20']);
    expect(timer.choices![1].label).toContain('15');
    expect(timer.choices![2].label).toContain('20');
  });
});

describe('kaboo setup and peek', () => {
  it('deals 4 cards each, one face up, and starts with the peek', () => {
    const s = kaboo.setup(['a', 'b', 'c', 'd'], { length: '100', timer: '15' });
    expect(s.slots.map((h) => h.length)).toEqual([4, 4, 4, 4]);
    expect(s.discard).toHaveLength(1);
    expect(s.deck).toHaveLength(54 - 17);
    expect(s.rules).toEqual({ length: '100', timer: 15, king: false });
    expect(s.phase).toBe('peek');
    expect(kaboo.currentPlayer(s)).toBeNull();
    expect(kaboo.deadline!(s)! - Date.now()).toBeLessThanOrEqual(KABOO_DEAL_MS + KABOO_PEEK_SECONDS * 1000);
  });

  it('lets each player look at 2 of their cards, then hides them', () => {
    let s = kaboo.setup(['a', 'b']);
    s = apply(s, { type: 'look', slot: 0 }, 'a');
    s = apply(s, { type: 'look', slot: 3 }, 'a');
    expect(error(s, { type: 'look', slot: 1 }, 'a')).toBe('Hai già guardato 2 carte');
    const v = kabooView(s, 'a');
    expect(v.slots[0][0]).toEqual(s.slots[0][0]);
    expect(v.slots[0][1]).toBe('back');
    expect(v.slots[0][3]).toEqual(s.slots[0][3]);
    expect(kabooView(s, 'b').slots[0][0]).toBe('back');
    s = kaboo.expire!(s, kaboo.deadline!(s)!);
    expect(s.phase).toBe('play');
    expect(kaboo.currentPlayer(s)).toBe('a');
    expect(kabooView(s, 'a').slots[0][0]).toBe('back');
    expect(error(s, { type: 'look', slot: 1 }, 'b')).toBe('Il tempo per guardare le carte è finito');
  });

  it('the CPU looks at its first two cards', () => {
    let s = kaboo.setup(['a', 'b']);
    s = apply(s, kabooCpuLook(s, 'b')!, 'b');
    s = apply(s, kabooCpuLook(s, 'b')!, 'b');
    expect(s.peeked[1]).toEqual([0, 1]);
    expect(kabooCpuLook(s, 'b')).toBeNull();
  });
});

describe('kaboo turns', () => {
  it('draws from the deck and keeps the card in place of one of yours', () => {
    let s = apply(playing(), { type: 'draw' });
    const drawn = s.drawn!;
    expect(kabooView(s, 'a').drawn).toEqual(drawn);
    expect(kabooView(s, 'b').drawn).toBeNull();
    expect(kabooView(s, 'b').holding).toBe(true);
    const old = s.slots[0][2]!;
    s = apply(s, { type: 'swap', slot: 2 });
    expect(s.slots[0][2]).toEqual(drawn);
    expect(s.discard.at(-1)).toEqual(old);
    expect(s.turn).toBe(1);
    expect(s.snapOpen).toBe(true);
  });

  it('a card taken from the discards must be kept', () => {
    let s = apply(playing(), { type: 'take' });
    expect(kabooView(s, 'b').drawn).toEqual(s.drawn);
    expect(error(s, { type: 'discard' }, 'a')).toBe('La carta presa dagli scarti va tenuta');
    s = apply(s, { type: 'swap', slot: 0 });
    expect(s.slots[0][0]!.rank).toBe(9);
  });

  it('only the current player moves', () => {
    expect(error(playing(), { type: 'draw' }, 'b')).toBe('Non è il tuo turno');
    expect(error(playing(), { type: 'draw' }, 'z')).toBe('Non partecipi a questa partita');
    expect(error(playing(), { type: 'swap', slot: 0 }, 'a')).toBe('Prima pesca una carta');
  });

  it('discarding a plain card passes the turn', () => {
    let s = playing({ deck: [c(3)] });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    expect(s.power).toBeNull();
    expect(s.turn).toBe(1);
  });
});

describe('kaboo powers', () => {
  it('7 or 8: look at one of your cards', () => {
    let s = apply(apply(playing({ deck: [c(7)] }), { type: 'draw' }), { type: 'discard' });
    expect(s.power).toBe('own');
    expect(s.turn).toBe(0);
    expect(error(s, { type: 'peek', owner: 1, slot: 0 }, 'a')).toBe('Scegli una delle tue carte');
    s = apply(s, { type: 'peek', owner: 0, slot: 1 });
    expect(kabooView(s, 'a').last).toMatchObject({ kind: 'peek', card: { rank: 2 } });
    expect(kabooView(s, 'b').last).toMatchObject({ kind: 'peek', card: null });
    expect(s.known[0]).toContain(s.slots[0][1]!.id);
    expect(s.turn).toBe(1);
  });

  it("9 or 10: look at an opponent's card", () => {
    const s = apply(apply(playing({ deck: [c(10)] }), { type: 'draw' }), { type: 'discard' });
    expect(s.power).toBe('other');
    expect(error(s, { type: 'peek', owner: 0, slot: 0 }, 'a')).toBe('Scegli una carta di un avversario');
    expect(apply(s, { type: 'peek', owner: 2, slot: 3 }).turn).toBe(1);
  });

  it('J or Q: swap two cards without looking, never the caller’s', () => {
    let s = apply(apply(playing({ deck: [c(11)], caller: 2 }), { type: 'draw' }), { type: 'discard' });
    expect(s.power).toBe('swap');
    expect(error(s, { type: 'exchange', a: { owner: 0, slot: 0 }, b: { owner: 2, slot: 0 } }, 'a')).toBe(
      'Le carte di chi ha chiamato «Change!» sono bloccate',
    );
    expect(error(s, { type: 'exchange', a: { owner: 0, slot: 0 }, b: { owner: 0, slot: 0 } }, 'a')).toBe(
      'Scegli due carte diverse',
    );
    const [mine, theirs] = [s.slots[0][0], s.slots[1][3]];
    s = apply(s, { type: 'exchange', a: { owner: 0, slot: 0 }, b: { owner: 1, slot: 3 } });
    expect(s.slots[0][0]).toEqual(theirs);
    expect(s.slots[1][3]).toEqual(mine);
  });

  it('black King variant: look at any card, then you may swap two', () => {
    expect(kabooPower(c(13, 2))).toBeNull();
    expect(kabooPower(c(13, 3), true)).toBe('look');
    expect(kabooPower(c(13, 0), true)).toBeNull();
    const base = playing({ deck: [c(13, 3), c(13, 2)], rules: { length: 'single', timer: 0, king: true } });
    let s = apply(apply(base, { type: 'draw' }), { type: 'discard' });
    expect(s.power).toBe('look');
    // Any card: one of yours or an opponent's.
    expect(error(s, { type: 'peek', owner: 0, slot: 1 }, 'a')).toBeNull();
    s = apply(s, { type: 'peek', owner: 1, slot: 0 });
    expect(s.known[0]).toContain(s.slots[1][0]!.id);
    expect(s.power).toBe('swap');
    expect(s.turn).toBe(0);
    const [mine, theirs] = [s.slots[0][3], s.slots[1][0]];
    s = apply(s, { type: 'exchange', a: { owner: 0, slot: 3 }, b: { owner: 1, slot: 0 } });
    expect([s.slots[0][3], s.slots[1][0]]).toEqual([theirs, mine]);
    expect(s.turn).toBe(1);
    // The swap is optional.
    const t = apply(
      apply(apply(apply(base, { type: 'draw' }), { type: 'discard' }), { type: 'peek', owner: 2, slot: 0 }),
      { type: 'skip' },
    );
    expect(t.turn).toBe(1);
  });

  it('the black King variant is an option, off by default', () => {
    expect(kaboo.setup(['a', 'b']).rules.king).toBe(false);
    expect(kaboo.setup(['a', 'b'], { king: 'look' }).rules.king).toBe(true);
  });

  it('the CPU uses the black King: it looks, then keeps or swaps', () => {
    let s = apply(
      apply(
        playing({ deck: [c(13, 3)], turn: 2, rules: { length: 'single', timer: 0, king: true } }),
        { type: 'draw' },
        'c',
      ),
      { type: 'discard' },
      'c',
    );
    for (const level of ['facile', 'medio', 'difficile'] as const) {
      const move = kabooCpuMove(s, 'c', level);
      expect(move.type).toBe('peek');
      expect(kaboo.checkMove(s, move, 'c').ok).toBe(true);
    }
    s = apply(s, kabooCpuMove(s, 'c', 'difficile'), 'c');
    expect(s.power).toBe('swap');
    expect(kaboo.checkMove(s, kabooCpuMove(s, 'c', 'difficile'), 'c').ok).toBe(true);
  });

  it('a CPU without cards skips the black King power', () => {
    const s = apply(
      apply(
        playing({ deck: [c(13, 3)], turn: 2, caller: 0, rules: { length: 'single', timer: 0, king: true } }),
        { type: 'draw' },
        'c',
      ),
      { type: 'discard' },
      'c',
    );
    s.slots[2] = [null, null, null, null];
    s.slots[1] = [null, null, null, null];
    expect(kabooCpuMove(s, 'c', 'difficile')).toEqual({ type: 'skip' });
  });

  it('a power can be skipped, and a card taken from the discards has none', () => {
    const s = apply(apply(apply(playing({ deck: [c(8)] }), { type: 'draw' }), { type: 'discard' }), { type: 'skip' });
    expect(s.turn).toBe(1);
    const t = apply(apply(playing({ discard: [c(8)] }), { type: 'take' }), { type: 'swap', slot: 0 });
    expect(t.power).toBeNull();
    expect(t.turn).toBe(1);
  });
});

describe('kaboo quick discard', () => {
  it('a matching card leaves the table, even out of turn', () => {
    // a discards a 5: c has four of them.
    let s = playing({ deck: [c(5, 0)] });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    expect(s.snapOpen).toBe(true);
    s = apply(s, { type: 'snap', slot: 2 }, 'c');
    expect(s.slots[2][2]).toBeNull();
    expect(s.discard.at(-1)!.rank).toBe(5);
    expect(error(s, { type: 'snap', slot: 0 }, 'c')).toBe('Troppo tardi per lo scarto rapido');
    expect(kabooView(s, 'a').slots[2][2]).toBeNull();
  });

  it('a wrong card is shown and costs a penalty card', () => {
    let s = apply(apply(playing({ deck: [c(6), c(5, 0)] }), { type: 'draw' }), { type: 'discard' });
    s = apply(s, { type: 'snap', slot: 0 }, 'b');
    expect(s.last).toMatchObject({ kind: 'snap', ok: false, penalty: true, card: { rank: 10 } });
    expect(s.slots[1]).toHaveLength(5);
    expect(s.slots[1][0]!.rank).toBe(10);
    expect(s.snapOpen).toBe(true);
  });

  it('the window closes when the next player draws', () => {
    let s = apply(apply(playing({ deck: [c(3), c(5, 0)] }), { type: 'draw' }), { type: 'discard' });
    s = apply(s, { type: 'draw' }, 'b');
    expect(error(s, { type: 'snap', slot: 0 }, 'c')).toBe('Troppo tardi per lo scarto rapido');
  });

  it('the CPU snaps a card it remembers', () => {
    let s = apply(apply(playing({ deck: [c(5, 0)] }), { type: 'draw' }), { type: 'discard' });
    expect(kabooCpuSnap(s, 'c', 'difficile')).toBeNull();
    s = { ...s, known: [[], [], [s.slots[2][3]!.id]] };
    expect(kabooCpuSnap(s, 'c', 'difficile')).toEqual({ type: 'snap', slot: 3 });
  });
});

describe('kaboo call and scoring', () => {
  it('after Kaboo the others play one turn, then the lowest total wins', () => {
    let s = apply(playing(), { type: 'kaboo' });
    expect(s.caller).toBe(0);
    expect(error(s, { type: 'kaboo' }, 'b')).toBe('«Change!» è già stato chiamato');
    expect(error(s, { type: 'snap', slot: 0 }, 'a')).toBe('Hai chiamato «Change!»: le tue carte sono bloccate');
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    expect(kaboo.result(s)).toBeNull();
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    expect(s.scores).toEqual([10, 40, 20]);
    expect(kaboo.result(s)).toEqual({ winners: ['a'] });
    expect(kabooView(s, 'b').slots[0][0]).toEqual(s.slots[0][0]);
  });

  it('red kings and jokers lower the total; a tie for everyone is a draw', () => {
    let s = playing({
      slots: [
        [c(13, 0), c(0)],
        [c(0), c(13, 1)],
        [c(1), c(0, null), c(0, null)],
      ],
    });
    s = apply(s, { type: 'kaboo' });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    expect(s.scores).toEqual([-1, -1, -1]);
    expect(kaboo.result(s)).toEqual({ winners: [] });
  });

  it('to 50 points: hands follow each other until someone reaches the target', () => {
    let s = playing({ rules: { length: '50', timer: 0, king: false }, totals: [0, 5, 0] });
    s = apply(s, { type: 'kaboo' });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    expect(s.phase).toBe('scored');
    expect(s.totals).toEqual([10, 45, 20]);
    expect(kaboo.result(s)).toBeNull();
    expect(error(s, { type: 'draw' }, 'b')).toBe('Aspetta che inizi il gioco');
    // The next hand starts by a move or after the pause, with the next player.
    expect(kaboo.deadline!(s)! - Date.now()).toBeLessThanOrEqual(KABOO_SCORE_SECONDS * 1000);
    const next = kaboo.expire!(s, kaboo.deadline!(s)!);
    expect(next.phase).toBe('peek');
    expect(next.hand).toBe(1);
    expect(next.turn).toBe(1);
    expect(next.totals).toEqual([10, 45, 20]);
    expect(apply(s, { type: 'next' }, 'c').phase).toBe('peek');
  });

  it('reaching the target ends the game: the lowest total wins', () => {
    let s = playing({ rules: { length: '50', timer: 0, king: false }, totals: [0, 25, 0] });
    s = apply(s, { type: 'kaboo' });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    s = apply(apply(s, { type: 'draw' }), { type: 'discard' });
    expect(s.totals).toEqual([10, 65, 20]);
    expect(s.phase).toBe('over');
    expect(kaboo.result(s)).toEqual({ winners: ['a'] });
    expect(kaboo.deadline!(s)).toBeNull();
  });
});

describe('kaboo time limits', () => {
  it('without a timer there is no deadline once the peek is over', () => {
    const s = kaboo.expire!(kaboo.setup(['a', 'b']), Date.now() + KABOO_DEAL_MS + KABOO_PEEK_SECONDS * 1000);
    expect(kaboo.deadline!(s)).toBeNull();
  });

  it('a move not made in time passes the turn, discarding the card in hand', () => {
    let s = kaboo.setup(['a', 'b'], { timer: '15' });
    const peekEnd = kaboo.deadline!(s)!;
    s = kaboo.expire!(s, peekEnd);
    expect(kaboo.deadline!(s)).toBe(peekEnd + 15_000);
    s = apply(s, { type: 'draw' });
    const drawn = s.drawn!;
    s = kaboo.expire!(s, kaboo.deadline!(s)!);
    expect(s.turn).toBe(1);
    expect(s.discard.at(-1)).toEqual(drawn);
    expect(s.power).toBeNull();
    expect(s.last).toEqual({ kind: 'timeout', player: 0 });
  });

  it('the time of a new turn counts from the end of the pause between turns', () => {
    const now = Date.now();
    const s = apply(apply(playing({ rules: { length: 'single', timer: 15, king: false } }), { type: 'draw' }), {
      type: 'discard',
    });
    expect(s.turn).toBe(1);
    expect(kaboo.deadline!(s)! - now).toBeGreaterThanOrEqual(KABOO_TURN_GAP_MS + 15_000);
    expect(kaboo.deadline!(s)! - Date.now()).toBeLessThanOrEqual(KABOO_TURN_GAP_MS + 15_000);
  });
});

describe('kaboo CPU', () => {
  it('swaps a remembered high card for a lower one', () => {
    let s = playing({ turn: 1, deck: [c(2)] });
    s = { ...s, known: [[], s.slots[1].map((x) => x!.id), []] };
    s = apply(s, kabooCpuMove(s, 'b', 'difficile'), 'b');
    expect(s.drawn?.rank).toBe(2);
    const move = kabooCpuMove(s, 'b', 'difficile');
    expect(move.type).toBe('swap');
  });

  it('calls Kaboo with a low known total after the first round', () => {
    const s = playing({ turns: 3 });
    const known = { ...s, known: [s.slots[0].map((x) => x!.id), [], []] };
    expect(kabooCpuMove(known, 'a', 'difficile')).toEqual({ type: 'draw' });
    const low = { ...known, slots: [[c(1), c(0), c(13, 0), c(2)], ...s.slots.slice(1)] };
    low.known = [low.slots[0].map((x) => x!.id), [], []];
    expect(kabooCpuMove(low, 'a', 'difficile')).toEqual({ type: 'kaboo' });
    expect(kabooCpuMove({ ...low, turns: 0 }, 'a', 'difficile')).not.toEqual({ type: 'kaboo' });
  });
});
