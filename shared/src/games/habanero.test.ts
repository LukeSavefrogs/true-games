import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  habanero,
  habaneroCounts,
  habaneroCpuDiscard,
  habaneroCpuMove,
  habaneroCpuSpit,
  habaneroView,
  HABANERO_HAND,
  HABANERO_SPARE_MILK,
  HABANERO_SPIT_LOCK_MS,
  type HabaneroCard,
  type HabaneroKind,
  type HabaneroLevel,
  type HabaneroMove,
  type HabaneroState,
} from './habanero';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const total = (s: HabaneroState) => s.deck.length + s.discard.length + s.hands.flat().length + (s.held ? 1 : 0);

let nextId = 1000;
const card = (kind: HabaneroKind): HabaneroCard => ({ id: nextId++, kind });

/** A game where p0 plays first, with the given hands and deck (top first). */
function game(hands: HabaneroKind[][], deck: HabaneroKind[]): HabaneroState {
  const s = habanero.setup(ids(hands.length));
  return { ...s, turn: 0, hands: hands.map((h) => h.map(card)), deck: deck.map(card), discard: [] };
}

function move(s: HabaneroState, player: string, m: HabaneroMove | Record<string, unknown>): HabaneroState {
  const check = habanero.checkMove(s, m, player);
  if (!check.ok) throw new Error(check.error);
  return habanero.applyMove(s, check.move, player);
}

const settle = (s: HabaneroState) => habanero.expire!(s, s.deadline!);
const held = (s: HabaneroState, player: string, kind: HabaneroKind) =>
  s.hands[s.players.indexOf(player)].find((x) => x.kind === kind)!.id;
const play = (s: HabaneroState, player: string, kind: HabaneroKind, target?: number, declared?: HabaneroKind) =>
  move(s, player, { type: 'play', card: held(s, player, kind), target, declared });
const kinds = (cards: HabaneroCard[]) => cards.map((c) => c.kind);
/** A Spit, then the moment in which no answer is taken goes by. */
const spit = (s: HabaneroState, player: string) => {
  const next = move(s, player, {
    type: 'spit',
    card: s.hands[s.players.indexOf(player)].find((x) => x.kind === 'spit')!.id,
  });
  vi.advanceTimersByTime(HABANERO_SPIT_LOCK_MS);
  return next;
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-17T12:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('habanero setup', () => {
  it.each([2, 3, 4, 5, 6])('deals with %i players', (n) => {
    const s = habanero.setup(ids(n));
    const common = Object.values(habaneroCounts(n)).reduce((a, b) => a + b, 0);
    expect(total(s)).toBe(common + n + HABANERO_SPARE_MILK + n - 1);
    for (const h of s.hands) {
      expect(h).toHaveLength(HABANERO_HAND + 1);
      expect(h.filter((c) => c.kind === 'milk')).toHaveLength(1);
      expect(h.some((c) => c.kind === 'habanero')).toBe(false);
    }
    expect(s.deck.filter((c) => c.kind === 'habanero')).toHaveLength(n - 1);
    expect(new Set([...s.deck, ...s.hands.flat()].map((c) => c.id)).size).toBe(total(s));
  });
});

describe('habanero deck', () => {
  it.each([2, 3])('keeps the old deck with %i players', (n) => {
    expect(habaneroCounts(n)).toEqual({
      fasting: 4,
      taste: 4,
      peek: 5,
      plating: 3,
      scrape: 4,
      stir: 4,
      steal: 4,
      flame: 0,
      hand: 0,
      garlic: 0,
      spit: 5,
    });
  });

  it.each([4, 5, 6])('has the new cards and grows with %i players', (n) => {
    const { peek, steal, ...others } = habaneroCounts(n);
    expect([peek, steal]).toEqual([5, 4]);
    expect(Object.keys(others)).toHaveLength(9);
    expect(new Set(Object.values(others))).toEqual(new Set([n]));
  });
});

describe('habanero Fiamma Alta', () => {
  it('makes the victim draw two cards, then the turn goes on', () => {
    let s = game([['flame'], [], [], []], ['steal', 'fasting', 'spit']);
    expect(habanero.checkMove(s, { type: 'play', card: s.hands[0][0].id, target: 0 }, 'p0').ok).toBe(false);
    s = settle(play(s, 'p0', 'flame', 2));
    expect(habanero.currentPlayer(s)).toBe('p2');
    expect(habanero.checkMove(s, { type: 'draw' }, 'p0').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'draw' }, 'p2').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'take' }, 'p0').ok).toBe(false);
    s = move(s, 'p2', { type: 'take' });
    expect(kinds(s.hands[2])).toEqual(['steal', 'fasting']);
    expect([s.turn, s.phase]).toEqual([0, 'play']);
    // The others don't see the cards drawn.
    const draws = (p: string) => habaneroView(s, p).events.flatMap((e) => (e.kind === 'draw' ? [e.card] : []));
    expect(draws('p2')).toHaveLength(2);
    expect(draws('p0')).toEqual([null, null]);
  });

  it('adds up when raised, back to who started it too', () => {
    let s = game(
      [['flame'], ['flame'], ['flame'], []],
      ['steal', 'steal', 'steal', 'steal', 'steal', 'steal', 'fasting'],
    );
    s = settle(play(s, 'p0', 'flame', 1));
    expect(habanero.checkMove(s, { type: 'raise', card: held(s, 'p1', 'flame'), target: 1 }, 'p1').ok).toBe(false);
    s = settle(move(s, 'p1', { type: 'raise', card: held(s, 'p1', 'flame'), target: 2 }));
    s = move(s, 'p2', { type: 'raise', card: held(s, 'p2', 'flame'), target: 0 });
    expect(s.events).toContainEqual(expect.objectContaining({ kind: 'raise', draws: 6 }));
    s = move(settle(s), 'p0', { type: 'take' });
    expect(s.hands.map((h) => h.length)).toEqual([6, 0, 0, 0]);
    // The forced draws don't end the turn.
    expect([s.turn, s.phase, s.turnsLeft]).toEqual([0, 'play', 1]);
  });

  it('is cancelled by the Sputa of the victim, who can be answered', () => {
    let s = game([['flame', 'spit'], ['spit'], [], []], ['steal', 'steal', 'steal']);
    s = settle(play(s, 'p0', 'flame', 1));
    const spat = spit(s, 'p1');
    s = settle(spat);
    expect([s.phase, s.turn, s.hands[1].length]).toEqual(['play', 0, 0]);
    s = settle(spit(spat, 'p0'));
    expect(habanero.currentPlayer(s)).toBe('p1');
    s = move(s, 'p1', { type: 'take' });
    expect(s.hands[1]).toHaveLength(2);
  });

  it('a cancelled raise goes back to who raised', () => {
    let s = game([['flame'], ['flame'], ['spit'], []], ['steal', 'steal', 'steal']);
    s = settle(play(s, 'p0', 'flame', 1));
    s = settle(move(s, 'p1', { type: 'raise', card: held(s, 'p1', 'flame'), target: 2 }));
    s = settle(spit(s, 'p2'));
    expect(habanero.currentPlayer(s)).toBe('p1');
    s = move(s, 'p1', { type: 'take' });
    expect(s.hands[1]).toHaveLength(2);
    expect(habanero.currentPlayer(s)).toBe('p0');
  });

  it('asks the victim at once when nobody else is left to answer', () => {
    let s = game([['flame'], []], ['steal', 'steal']);
    s = play(s, 'p0', 'flame', 1);
    expect(s.phase).toBe('flame');
    s = settle({ ...s, deadline: 1 });
    expect(s.hands[1]).toHaveLength(2);
  });

  it('keeps drawing after a Habanero put back with the milk', () => {
    let s = game([['flame'], ['milk'], [], []], ['habanero', 'steal', 'fasting']);
    s = move(settle(play(s, 'p0', 'flame', 1)), 'p1', { type: 'take' });
    expect(s.phase).toBe('insert');
    expect(habanero.currentPlayer(s)).toBe('p1');
    expect(habanero.checkMove(s, { type: 'insert', pos: 0 }, 'p0').ok).toBe(false);
    s = move(s, 'p1', { type: 'insert', pos: 2 });
    expect(kinds(s.hands[1])).toEqual(['steal']);
    expect(habaneroView(s, 'p1').traps).toEqual([1]);
    expect([s.turn, s.phase]).toEqual([0, 'play']);
  });

  it('can eliminate the victim without taking the turn away', () => {
    let s = game([['flame'], ['steal'], [], []], ['habanero', 'steal', 'habanero', 'habanero']);
    s = move(settle(play(s, 'p0', 'flame', 1)), 'p1', { type: 'take' });
    expect(s.alive).toEqual([true, false, true, true]);
    expect([s.turn, s.phase, s.deck.length]).toEqual([0, 'play', 3]);
  });

  it('passes the turn when it comes back and eliminates the current player', () => {
    let s = game([['flame'], ['flame'], [], []], ['habanero', 'steal', 'habanero', 'habanero']);
    s = settle(play(s, 'p0', 'flame', 1));
    s = settle(move(s, 'p1', { type: 'raise', card: held(s, 'p1', 'flame'), target: 0 }));
    s = move(s, 'p0', { type: 'take' });
    expect(s.alive[0]).toBe(false);
    expect([s.turn, s.phase]).toEqual([1, 'play']);
  });
});

describe('habanero Mano in pentola', () => {
  it('takes the card asked for, if the victim has it', () => {
    let s = game([['hand'], ['fasting', 'milk'], [], []], ['steal']);
    s = settle(play(s, 'p0', 'hand', 1, 'milk'));
    expect(kinds(s.hands[0])).toEqual(['milk']);
    expect(kinds(s.hands[1])).toEqual(['fasting']);
    expect([s.turn, s.phase]).toEqual([0, 'play']);
  });

  it('does nothing otherwise', () => {
    let s = game([['hand'], ['fasting'], [], []], ['steal']);
    s = settle(play(s, 'p0', 'hand', 1, 'milk'));
    expect(s.hands.map((h) => h.length)).toEqual([0, 1, 0, 0]);
    expect(s.events).toContainEqual(expect.objectContaining({ kind: 'claim', found: false, card: null }));
  });

  it('needs a victim with cards and a card that can be in a hand', () => {
    const s = game([['hand'], ['fasting'], [], []], ['steal']);
    const ok = (m: object) => habanero.checkMove(s, { type: 'play', card: s.hands[0][0].id, ...m }, 'p0').ok;
    expect(ok({ target: 1 })).toBe(false);
    expect(ok({ target: 1, declared: 'pizza' })).toBe(false);
    expect(ok({ target: 1, declared: 'habanero' })).toBe(false);
    expect(ok({ target: 2, declared: 'milk' })).toBe(false);
    expect(ok({ target: 1, declared: 'milk' })).toBe(true);
  });
});

describe('habanero Spicchio d’Aglio', () => {
  it('makes every opponent with cards throw one away, unused', () => {
    let s = game([['garlic', 'steal'], ['fasting', 'milk'], [], ['taste']], ['steal']);
    s = settle(play(s, 'p0', 'garlic'));
    expect(habaneroView(s, 'p1').discarding).toEqual([1, 3]);
    expect(habanero.currentPlayer(s)).toBeNull();
    expect(habanero.checkMove(s, { type: 'draw' }, 'p0').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'discard', card: s.hands[0][0].id }, 'p0').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'discard', card: s.hands[1][0].id }, 'p3').ok).toBe(false);
    s = move(s, 'p3', { type: 'discard', card: s.hands[3][0].id });
    s = move(s, 'p1', { type: 'discard', card: held(s, 'p1', 'fasting') });
    expect(s.hands.map(kinds)).toEqual([['steal'], ['milk'], [], []]);
    expect(kinds(s.discard)).toEqual(['garlic', 'taste', 'fasting']);
    expect([s.turn, s.turnsLeft, s.phase]).toEqual([0, 1, 'play']);
  });

  it('throws a random card for whoever runs out of time', () => {
    let s = { ...game([['garlic'], ['fasting', 'milk'], ['steal'], []], ['steal']), rules: { timer: 20 } };
    s = settle(settle(play(s, 'p0', 'garlic')));
    expect(s.hands.map((h) => h.length)).toEqual([0, 1, 0, 0]);
    expect(s.phase).toBe('play');
  });

  it('does nothing when nobody has cards', () => {
    const s = settle(play(game([['garlic'], [], [], []], ['steal']), 'p0', 'garlic'));
    expect([s.turn, s.phase]).toEqual([0, 'play']);
  });
});

describe('habanero turns', () => {
  it('draws and passes the turn', () => {
    let s = game([[], []], ['fasting', 'steal']);
    s = move(s, 'p0', { type: 'draw' });
    expect(s.hands[0].map((c) => c.kind)).toEqual(['fasting']);
    expect(s.turn).toBe(1);
    expect(habanero.checkMove(s, { type: 'draw' }, 'p0').ok).toBe(false);
  });

  it('eliminates whoever draws a Habanero without milk', () => {
    let s = game([['steal'], ['milk'], []], ['habanero', 'fasting', 'habanero']);
    s = move(s, 'p0', { type: 'draw' });
    expect(s.alive).toEqual([false, true, true]);
    expect(s.discard.map((c) => c.kind)).toEqual(['steal', 'habanero']);
    expect(s.turn).toBe(1);
    expect(habanero.result(s)).toBeNull();
  });

  it('saves with milk and puts the Habanero back where chosen', () => {
    let s = game([['milk', 'steal'], []], ['habanero', 'fasting', 'spit']);
    // p1 had seen the deck: putting a card back makes them forget it.
    s = { ...s, known: [[], s.deck.slice(1).map((c) => c.id)] };
    s = move(s, 'p0', { type: 'draw' });
    expect(s.phase).toBe('insert');
    expect(s.hands[0].map((c) => c.kind)).toEqual(['steal']);
    expect(habanero.checkMove(s, { type: 'insert', pos: 3 }, 'p0').ok).toBe(false);
    s = move(s, 'p0', { type: 'insert', pos: 1 });
    expect(s.deck.map((c) => c.kind)).toEqual(['fasting', 'habanero', 'spit']);
    expect(s.turn).toBe(1);
    // Only who put it back knows where it is.
    expect(habaneroView(s, 'p0').traps).toEqual([1]);
    expect(habaneroView(s, 'p1').traps).toEqual([]);
    expect(s.known[1]).toEqual([]);
    const e = habaneroView(s, 'p1').events.find((x) => x.kind === 'insert');
    expect(e).toMatchObject({ pos: null });
  });

  it('ends with the last player left', () => {
    let s = game([[], []], ['habanero']);
    s = move(s, 'p0', { type: 'draw' });
    expect(habanero.result(s)).toEqual({ winners: ['p1'] });
    expect(habanero.checkMove(s, { type: 'draw' }, 'p1').ok).toBe(false);
  });

  it('skips the draw with Digiuno, once the Sputa time is over', () => {
    let s = game([['fasting'], []], ['steal', 'steal']);
    s = play(s, 'p0', 'fasting');
    expect(s.phase).toBe('pending');
    expect(habanero.currentPlayer(s)).toBeNull();
    expect(habanero.checkMove(s, { type: 'draw' }, 'p0').ok).toBe(false);
    s = settle(s);
    expect(s.turn).toBe(1);
    expect(s.deck).toHaveLength(2);
  });

  it('adds up the turns of Assaggia tu', () => {
    let s = game([['taste'], ['taste'], []], ['steal', 'steal', 'steal', 'steal', 'steal', 'steal']);
    s = settle(play(s, 'p0', 'taste'));
    expect([s.turn, s.turnsLeft]).toEqual([1, 2]);
    s = settle(play(s, 'p1', 'taste'));
    expect([s.turn, s.turnsLeft]).toEqual([2, 4]);
    for (let i = 0; i < 4; i++) {
      expect(s.turn).toBe(2);
      s = move(s, 'p2', { type: 'draw' });
    }
    expect([s.turn, s.turnsLeft]).toEqual([0, 1]);
  });

  it('draws from the bottom with Raschia il fondo', () => {
    let s = game([['scrape'], []], ['habanero', 'peek']);
    s = settle(play(s, 'p0', 'scrape'));
    expect(s.hands[0].map((c) => c.kind)).toEqual(['peek']);
    expect(s.deck.map((c) => c.kind)).toEqual(['habanero']);
    expect(s.turn).toBe(1);
  });

  it('shows the top three cards with Sbirciata, to the player only', () => {
    let s = game([['peek'], []], ['steal', 'habanero', 'fasting', 'spit']);
    s = settle(play(s, 'p0', 'peek'));
    expect(s.turn).toBe(0);
    expect(s.phase).toBe('play');
    const mine = habaneroView(s, 'p0');
    expect(mine.top.map((c) => c?.kind)).toEqual(['steal', 'habanero', 'fasting']);
    expect(mine.events.find((e) => e.kind === 'peek')).toMatchObject({
      cards: [{ kind: 'steal' }, { kind: 'habanero' }, { kind: 'fasting' }],
    });
    const theirs = habaneroView(s, 'p1');
    expect(theirs.top).toEqual([null, null, null]);
    expect(theirs.events.find((e) => e.kind === 'peek')).toMatchObject({ cards: null });
  });

  it('reorders the top cards with Impiattamento', () => {
    let s = game([['plating'], []], ['habanero', 'steal', 'fasting', 'spit']);
    s = settle(play(s, 'p0', 'plating'));
    expect(s.phase).toBe('arrange');
    expect(habaneroView(s, 'p0').arrange).toHaveLength(3);
    expect(habaneroView(s, 'p1').arrange).toBeNull();
    expect(habanero.checkMove(s, { type: 'arrange', order: [0, 0, 1] }, 'p0').ok).toBe(false);
    s = move(s, 'p0', { type: 'arrange', order: [1, 2, 0] });
    expect(s.deck.map((c) => c.kind)).toEqual(['steal', 'fasting', 'habanero', 'spit']);
    expect(s.phase).toBe('play');
  });

  it.each([
    ['plating', false],
    ['peek', true],
  ] as const)('%s: the others still know the top cards = %s', (kind, kept) => {
    let s = game([['fasting', kind], []], ['fasting', 'steal', 'spit', 'stir', 'fasting']);
    // p1 put a Habanero back on top and knows where it is.
    const hot = card('habanero');
    s = { ...s, deck: [hot, ...s.deck], known: [[], [hot.id, s.deck[3].id]] };
    s = settle(play(s, 'p0', kind));
    if (kind === 'plating') s = move(s, 'p0', { type: 'arrange', order: [2, 1, 0] });
    const at = s.deck.findIndex((c) => c.id === hot.id);
    expect(s.known[0]).toEqual(expect.arrayContaining(s.deck.slice(0, 3).map((c) => c.id)));
    expect(habaneroView(s, 'p0').traps).toEqual([at]);
    expect(habaneroView(s, 'p1').traps).toEqual(kept ? [at] : []);
    expect(s.known[1]).toContain(s.deck[4].id);
  });

  it('shuffles and forgets with Rimescola', () => {
    let s = game([['peek', 'stir'], []], ['steal', 'habanero', 'fasting']);
    s = settle(play(s, 'p0', 'peek'));
    s = { ...s, known: [s.known[0], [s.deck[1].id]] };
    s = settle(play(s, 'p0', 'stir'));
    expect(s.known).toEqual([[], []]);
    expect(s.deck).toHaveLength(3);
  });

  it('steals a card with Ruba ingrediente', () => {
    let s = game([['steal'], ['fasting'], []], ['spit']);
    expect(habanero.checkMove(s, { type: 'play', card: s.hands[0][0].id, target: 2 }, 'p0').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'play', card: s.hands[0][0].id, target: 0 }, 'p0').ok).toBe(false);
    s = settle(play(s, 'p0', 'steal', 1));
    expect(s.hands[0].map((c) => c.kind)).toEqual(['fasting']);
    expect(s.hands[1]).toEqual([]);
    const seen = (p: string) => habaneroView(s, p).events.find((e) => e.kind === 'steal');
    expect(seen('p1')).toMatchObject({ card: { kind: 'fasting' } });
    expect(seen('p2')).toMatchObject({ card: null });
  });
});

describe('habanero spit', () => {
  it('cancels a card, even out of turn', () => {
    let s = game([['fasting'], ['spit']], ['steal']);
    s = play(s, 'p0', 'fasting');
    s = spit(s, 'p1');
    s = settle(s);
    expect(s.turn).toBe(0);
    expect(s.phase).toBe('play');
    expect(s.events).toContainEqual(expect.objectContaining({ kind: 'resolve', cancelled: true }));
  });

  it('a Sputa on a Sputa lets the card work', () => {
    let s = game([['fasting', 'spit'], ['spit']], ['steal']);
    s = play(s, 'p0', 'fasting');
    // Not on your own card.
    expect(habanero.checkMove(s, { type: 'spit', card: s.hands[0].find((c) => c.kind === 'spit')!.id }, 'p0').ok).toBe(
      false,
    );
    s = spit(s, 'p1');
    s = spit(s, 'p0');
    s = settle(s);
    expect(s.turn).toBe(1);
  });

  it('starts the answer time again on every Sputa', () => {
    let s = game([['fasting'], ['spit']], ['steal']);
    s = play(s, 'p0', 'fasting');
    const first = s.deadline!;
    s = spit(s, 'p1');
    expect(s.deadline!).toBeGreaterThanOrEqual(first);
    expect(habanero.expire!(s, first - 1)).toBe(s);
  });

  it('takes effect once everyone else lets it pass', () => {
    let s = game([['fasting'], ['spit'], []], ['steal']);
    s = play(s, 'p0', 'fasting');
    // Not the one who played it.
    expect(habanero.checkMove(s, { type: 'pass' }, 'p0').ok).toBe(false);
    s = move(s, 'p1', { type: 'pass' });
    expect(s.phase).toBe('pending');
    // Once passed, no Spit on the same card.
    expect(habanero.checkMove(s, { type: 'spit', card: s.hands[1][0].id }, 'p1').ok).toBe(false);
    s = move(s, 'p2', { type: 'pass' });
    expect(s.phase).toBe('play');
    expect(s.turn).toBe(1);
  });

  it('asks everyone again after a Sputa', () => {
    let s = game([['fasting'], ['spit'], []], ['steal']);
    s = play(s, 'p0', 'fasting');
    s = move(s, 'p2', { type: 'pass' });
    s = spit(s, 'p1');
    s = move(s, 'p0', { type: 'pass' });
    expect(s.phase).toBe('pending');
    s = move(s, 'p2', { type: 'pass' });
    expect(s.events).toContainEqual(expect.objectContaining({ kind: 'resolve', cancelled: true }));
    expect(s.turn).toBe(0);
  });

  it('takes no answer just after a Sputa', () => {
    let s = game([['fasting'], ['spit'], ['spit']], ['steal']);
    s = play(s, 'p0', 'fasting');
    s = move(s, 'p1', { type: 'spit', card: s.hands[1][0].id });
    expect(habanero.checkMove(s, { type: 'spit', card: s.hands[2][0].id }, 'p2').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'pass' }, 'p0').ok).toBe(false);
    vi.advanceTimersByTime(HABANERO_SPIT_LOCK_MS);
    expect(habanero.checkMove(s, { type: 'spit', card: s.hands[2][0].id }, 'p2').ok).toBe(true);
  });

  it('needs a card on the table', () => {
    const s = game([[], ['spit']], ['steal']);
    expect(habanero.checkMove(s, { type: 'spit', card: s.hands[1][0].id }, 'p1').ok).toBe(false);
  });
});

describe('habanero time limit', () => {
  it('draws for whoever runs out of time', () => {
    let s = { ...game([[], []], ['steal', 'steal']), rules: { timer: 20 } };
    s = move(s, 'p0', { type: 'draw' });
    expect(s.deadline).not.toBeNull();
    s = settle(s);
    expect(s.hands[1]).toHaveLength(1);
    expect(s.turn).toBe(0);
  });
});

describe('habanero CPU', () => {
  it('escapes a Habanero it knows is on top', () => {
    let s = game([['peek', 'fasting'], []], ['habanero', 'steal', 'steal']);
    s = settle(play(s, 'p0', 'peek'));
    expect(habaneroCpuMove(s, 'p0', 'medium')).toEqual({ type: 'play', card: s.hands[0][0].id });
  });

  it('makes someone else draw the Habanero on top', () => {
    let s = game([['peek', 'flame'], [], [], []], ['habanero', 'steal', 'steal', 'habanero', 'habanero']);
    s = settle(play(s, 'p0', 'peek'));
    expect(habaneroCpuMove(s, 'p0', 'medium')).toMatchObject({ type: 'play', card: s.hands[0][0].id });
  });

  it('keeps the milk when it has to throw a card away', () => {
    const s = settle(play(game([['garlic'], ['milk', 'steal'], [], []], ['steal']), 'p0', 'garlic'));
    expect(habaneroCpuDiscard(s, 'p1', 'hard')).toEqual({ type: 'discard', card: held(s, 'p1', 'steal') });
    expect(habaneroCpuDiscard(s, 'p2')).toBeNull();
  });

  it('defends itself from Assaggia tu with a Sputa', () => {
    let s = game([['taste'], ['spit']], ['steal']);
    s = play(s, 'p0', 'taste');
    let answered = 0;
    for (let i = 0; i < 50; i++) if (habaneroCpuSpit(s, 'p1', 'hard')) answered++;
    expect(answered).toBeGreaterThan(25);
  });

  it.each<[number, HabaneroLevel]>([
    [2, 'easy'],
    [3, 'medium'],
    [4, 'hard'],
    [5, 'medium'],
    [6, 'easy'],
    [6, 'hard'],
  ])('plays whole games with %i players (%s), answering with Sputas', (n, level) => {
    for (let round = 0; round < 20; round++) {
      let s = habanero.setup(ids(n), round % 2 ? { timer: '20' } : {});
      const size = total(s);
      for (let steps = 0; !habanero.result(s); steps++) {
        if (steps > 5000) throw new Error('the game did not end');
        if (s.phase === 'pending') {
          const answer = s.players.map((p) => [p, habaneroCpuSpit(s, p, level)] as const).find(([, m]) => m);
          s = answer ? move(s, answer[0], answer[1]!) : settle(s);
          if (answer) vi.advanceTimersByTime(HABANERO_SPIT_LOCK_MS);
        } else if (s.phase === 'discard') {
          const p = s.players[s.discarding![0]];
          s = move(s, p, habaneroCpuDiscard(s, p, level)!);
        } else {
          const p = habanero.currentPlayer(s)!;
          s = move(s, p, habaneroCpuMove(s, p, level));
        }
        expect(total(s)).toBe(size);
      }
      expect(s.alive.filter(Boolean)).toHaveLength(1);
      expect(s.out).toHaveLength(n - 1);
    }
  });
});
