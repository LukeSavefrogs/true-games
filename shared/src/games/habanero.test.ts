import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  habanero,
  habaneroCpuMove,
  habaneroCpuSputa,
  habaneroView,
  HABANERO_COUNTS,
  HABANERO_HAND,
  HABANERO_SPARE_MILK,
  HABANERO_SPUTA_LOCK_MS,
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
const play = (s: HabaneroState, player: string, kind: HabaneroKind, target?: number) => {
  const c = s.hands[s.players.indexOf(player)].find((x) => x.kind === kind)!;
  return move(s, player, target === undefined ? { type: 'play', card: c.id } : { type: 'play', card: c.id, target });
};
/** A Sputa, then the moment in which no answer is taken goes by. */
const sputa = (s: HabaneroState, player: string) => {
  const next = move(s, player, {
    type: 'sputa',
    card: s.hands[s.players.indexOf(player)].find((x) => x.kind === 'sputa')!.id,
  });
  vi.advanceTimersByTime(HABANERO_SPUTA_LOCK_MS);
  return next;
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-17T12:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('habanero setup', () => {
  it.each([2, 3, 4])('deals with %i players', (n) => {
    const s = habanero.setup(ids(n));
    const common = Object.values(HABANERO_COUNTS).reduce((a, b) => a + b, 0);
    expect(total(s)).toBe(common + n + HABANERO_SPARE_MILK + n - 1);
    for (const h of s.hands) {
      expect(h).toHaveLength(HABANERO_HAND + 1);
      expect(h.filter((c) => c.kind === 'latte')).toHaveLength(1);
      expect(h.some((c) => c.kind === 'habanero')).toBe(false);
    }
    expect(s.deck.filter((c) => c.kind === 'habanero')).toHaveLength(n - 1);
    expect(new Set([...s.deck, ...s.hands.flat()].map((c) => c.id)).size).toBe(total(s));
  });
});

describe('habanero turns', () => {
  it('draws and passes the turn', () => {
    let s = game([[], []], ['digiuno', 'ruba']);
    s = move(s, 'p0', { type: 'draw' });
    expect(s.hands[0].map((c) => c.kind)).toEqual(['digiuno']);
    expect(s.turn).toBe(1);
    expect(habanero.checkMove(s, { type: 'draw' }, 'p0').ok).toBe(false);
  });

  it('eliminates whoever draws a Habanero without milk', () => {
    let s = game([['ruba'], ['latte'], []], ['habanero', 'digiuno', 'habanero']);
    s = move(s, 'p0', { type: 'draw' });
    expect(s.alive).toEqual([false, true, true]);
    expect(s.discard.map((c) => c.kind)).toEqual(['ruba', 'habanero']);
    expect(s.turn).toBe(1);
    expect(habanero.result(s)).toBeNull();
  });

  it('saves with milk and puts the Habanero back where chosen', () => {
    let s = game([['latte', 'ruba'], []], ['habanero', 'digiuno', 'sputa']);
    // p1 had seen the deck: putting a card back makes them forget it.
    s = { ...s, known: [[], s.deck.slice(1).map((c) => c.id)] };
    s = move(s, 'p0', { type: 'draw' });
    expect(s.phase).toBe('insert');
    expect(s.hands[0].map((c) => c.kind)).toEqual(['ruba']);
    expect(habanero.checkMove(s, { type: 'insert', pos: 3 }, 'p0').ok).toBe(false);
    s = move(s, 'p0', { type: 'insert', pos: 1 });
    expect(s.deck.map((c) => c.kind)).toEqual(['digiuno', 'habanero', 'sputa']);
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
    let s = game([['digiuno'], []], ['ruba', 'ruba']);
    s = play(s, 'p0', 'digiuno');
    expect(s.phase).toBe('pending');
    expect(habanero.currentPlayer(s)).toBeNull();
    expect(habanero.checkMove(s, { type: 'draw' }, 'p0').ok).toBe(false);
    s = settle(s);
    expect(s.turn).toBe(1);
    expect(s.deck).toHaveLength(2);
  });

  it('adds up the turns of Assaggia tu', () => {
    let s = game([['assaggia'], ['assaggia'], []], ['ruba', 'ruba', 'ruba', 'ruba', 'ruba', 'ruba']);
    s = settle(play(s, 'p0', 'assaggia'));
    expect([s.turn, s.turnsLeft]).toEqual([1, 2]);
    s = settle(play(s, 'p1', 'assaggia'));
    expect([s.turn, s.turnsLeft]).toEqual([2, 4]);
    for (let i = 0; i < 4; i++) {
      expect(s.turn).toBe(2);
      s = move(s, 'p2', { type: 'draw' });
    }
    expect([s.turn, s.turnsLeft]).toEqual([0, 1]);
  });

  it('draws from the bottom with Raschia il fondo', () => {
    let s = game([['raschia'], []], ['habanero', 'sbirciata']);
    s = settle(play(s, 'p0', 'raschia'));
    expect(s.hands[0].map((c) => c.kind)).toEqual(['sbirciata']);
    expect(s.deck.map((c) => c.kind)).toEqual(['habanero']);
    expect(s.turn).toBe(1);
  });

  it('shows the top three cards with Sbirciata, to the player only', () => {
    let s = game([['sbirciata'], []], ['ruba', 'habanero', 'digiuno', 'sputa']);
    s = settle(play(s, 'p0', 'sbirciata'));
    expect(s.turn).toBe(0);
    expect(s.phase).toBe('play');
    const mine = habaneroView(s, 'p0');
    expect(mine.top.map((c) => c?.kind)).toEqual(['ruba', 'habanero', 'digiuno']);
    expect(mine.events.find((e) => e.kind === 'peek')).toMatchObject({
      cards: [{ kind: 'ruba' }, { kind: 'habanero' }, { kind: 'digiuno' }],
    });
    const theirs = habaneroView(s, 'p1');
    expect(theirs.top).toEqual([null, null, null]);
    expect(theirs.events.find((e) => e.kind === 'peek')).toMatchObject({ cards: null });
  });

  it('reorders the top cards with Impiattamento', () => {
    let s = game([['impiattamento'], []], ['habanero', 'ruba', 'digiuno', 'sputa']);
    s = settle(play(s, 'p0', 'impiattamento'));
    expect(s.phase).toBe('arrange');
    expect(habaneroView(s, 'p0').arrange).toHaveLength(3);
    expect(habaneroView(s, 'p1').arrange).toBeNull();
    expect(habanero.checkMove(s, { type: 'arrange', order: [0, 0, 1] }, 'p0').ok).toBe(false);
    s = move(s, 'p0', { type: 'arrange', order: [1, 2, 0] });
    expect(s.deck.map((c) => c.kind)).toEqual(['ruba', 'digiuno', 'habanero', 'sputa']);
    expect(s.phase).toBe('play');
  });

  it.each([
    ['impiattamento', false],
    ['sbirciata', true],
  ] as const)('%s: the others still know the top cards = %s', (kind, kept) => {
    let s = game([['digiuno', kind], []], ['digiuno', 'ruba', 'sputa', 'rimescola', 'digiuno']);
    // p1 put a Habanero back on top and knows where it is.
    const hot = card('habanero');
    s = { ...s, deck: [hot, ...s.deck], known: [[], [hot.id, s.deck[3].id]] };
    s = settle(play(s, 'p0', kind));
    if (kind === 'impiattamento') s = move(s, 'p0', { type: 'arrange', order: [2, 1, 0] });
    const at = s.deck.findIndex((c) => c.id === hot.id);
    expect(s.known[0]).toEqual(expect.arrayContaining(s.deck.slice(0, 3).map((c) => c.id)));
    expect(habaneroView(s, 'p0').traps).toEqual([at]);
    expect(habaneroView(s, 'p1').traps).toEqual(kept ? [at] : []);
    expect(s.known[1]).toContain(s.deck[4].id);
  });

  it('shuffles and forgets with Rimescola', () => {
    let s = game([['sbirciata', 'rimescola'], []], ['ruba', 'habanero', 'digiuno']);
    s = settle(play(s, 'p0', 'sbirciata'));
    s = { ...s, known: [s.known[0], [s.deck[1].id]] };
    s = settle(play(s, 'p0', 'rimescola'));
    expect(s.known).toEqual([[], []]);
    expect(s.deck).toHaveLength(3);
  });

  it('steals a card with Ruba ingrediente', () => {
    let s = game([['ruba'], ['digiuno'], []], ['sputa']);
    expect(habanero.checkMove(s, { type: 'play', card: s.hands[0][0].id, target: 2 }, 'p0').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'play', card: s.hands[0][0].id, target: 0 }, 'p0').ok).toBe(false);
    s = settle(play(s, 'p0', 'ruba', 1));
    expect(s.hands[0].map((c) => c.kind)).toEqual(['digiuno']);
    expect(s.hands[1]).toEqual([]);
    const seen = (p: string) => habaneroView(s, p).events.find((e) => e.kind === 'steal');
    expect(seen('p1')).toMatchObject({ card: { kind: 'digiuno' } });
    expect(seen('p2')).toMatchObject({ card: null });
  });
});

describe('habanero sputa', () => {
  it('cancels a card, even out of turn', () => {
    let s = game([['digiuno'], ['sputa']], ['ruba']);
    s = play(s, 'p0', 'digiuno');
    s = sputa(s, 'p1');
    s = settle(s);
    expect(s.turn).toBe(0);
    expect(s.phase).toBe('play');
    expect(s.events).toContainEqual(expect.objectContaining({ kind: 'resolve', cancelled: true }));
  });

  it('a Sputa on a Sputa lets the card work', () => {
    let s = game([['digiuno', 'sputa'], ['sputa']], ['ruba']);
    s = play(s, 'p0', 'digiuno');
    // Not on your own card.
    expect(
      habanero.checkMove(s, { type: 'sputa', card: s.hands[0].find((c) => c.kind === 'sputa')!.id }, 'p0').ok,
    ).toBe(false);
    s = sputa(s, 'p1');
    s = sputa(s, 'p0');
    s = settle(s);
    expect(s.turn).toBe(1);
  });

  it('starts the answer time again on every Sputa', () => {
    let s = game([['digiuno'], ['sputa']], ['ruba']);
    s = play(s, 'p0', 'digiuno');
    const first = s.deadline!;
    s = sputa(s, 'p1');
    expect(s.deadline!).toBeGreaterThanOrEqual(first);
    expect(habanero.expire!(s, first - 1)).toBe(s);
  });

  it('takes effect once everyone else lets it pass', () => {
    let s = game([['digiuno'], ['sputa'], []], ['ruba']);
    s = play(s, 'p0', 'digiuno');
    // Not the one who played it.
    expect(habanero.checkMove(s, { type: 'pass' }, 'p0').ok).toBe(false);
    s = move(s, 'p1', { type: 'pass' });
    expect(s.phase).toBe('pending');
    // Once passed, no Sputa on the same card.
    expect(habanero.checkMove(s, { type: 'sputa', card: s.hands[1][0].id }, 'p1').ok).toBe(false);
    s = move(s, 'p2', { type: 'pass' });
    expect(s.phase).toBe('play');
    expect(s.turn).toBe(1);
  });

  it('asks everyone again after a Sputa', () => {
    let s = game([['digiuno'], ['sputa'], []], ['ruba']);
    s = play(s, 'p0', 'digiuno');
    s = move(s, 'p2', { type: 'pass' });
    s = sputa(s, 'p1');
    s = move(s, 'p0', { type: 'pass' });
    expect(s.phase).toBe('pending');
    s = move(s, 'p2', { type: 'pass' });
    expect(s.events).toContainEqual(expect.objectContaining({ kind: 'resolve', cancelled: true }));
    expect(s.turn).toBe(0);
  });

  it('takes no answer just after a Sputa', () => {
    let s = game([['digiuno'], ['sputa'], ['sputa']], ['ruba']);
    s = play(s, 'p0', 'digiuno');
    s = move(s, 'p1', { type: 'sputa', card: s.hands[1][0].id });
    expect(habanero.checkMove(s, { type: 'sputa', card: s.hands[2][0].id }, 'p2').ok).toBe(false);
    expect(habanero.checkMove(s, { type: 'pass' }, 'p0').ok).toBe(false);
    vi.advanceTimersByTime(HABANERO_SPUTA_LOCK_MS);
    expect(habanero.checkMove(s, { type: 'sputa', card: s.hands[2][0].id }, 'p2').ok).toBe(true);
  });

  it('needs a card on the table', () => {
    const s = game([[], ['sputa']], ['ruba']);
    expect(habanero.checkMove(s, { type: 'sputa', card: s.hands[1][0].id }, 'p1').ok).toBe(false);
  });
});

describe('habanero time limit', () => {
  it('draws for whoever runs out of time', () => {
    let s = { ...game([[], []], ['ruba', 'ruba']), rules: { timer: 20 } };
    s = move(s, 'p0', { type: 'draw' });
    expect(s.deadline).not.toBeNull();
    s = settle(s);
    expect(s.hands[1]).toHaveLength(1);
    expect(s.turn).toBe(0);
  });
});

describe('habanero CPU', () => {
  it('escapes a Habanero it knows is on top', () => {
    let s = game([['sbirciata', 'digiuno'], []], ['habanero', 'ruba', 'ruba']);
    s = settle(play(s, 'p0', 'sbirciata'));
    expect(habaneroCpuMove(s, 'p0', 'medio')).toEqual({ type: 'play', card: s.hands[0][0].id });
  });

  it('defends itself from Assaggia tu with a Sputa', () => {
    let s = game([['assaggia'], ['sputa']], ['ruba']);
    s = play(s, 'p0', 'assaggia');
    let answered = 0;
    for (let i = 0; i < 50; i++) if (habaneroCpuSputa(s, 'p1', 'difficile')) answered++;
    expect(answered).toBeGreaterThan(25);
  });

  it.each<[number, HabaneroLevel]>([
    [2, 'facile'],
    [3, 'medio'],
    [4, 'difficile'],
  ])('plays whole games with %i players (%s), answering with Sputas', (n, level) => {
    for (let round = 0; round < 20; round++) {
      let s = habanero.setup(ids(n), round % 2 ? { timer: '20' } : {});
      const size = total(s);
      for (let steps = 0; !habanero.result(s); steps++) {
        if (steps > 5000) throw new Error('the game did not end');
        if (s.phase === 'pending') {
          const answer = s.players.map((p) => [p, habaneroCpuSputa(s, p, level)] as const).find(([, m]) => m);
          s = answer ? move(s, answer[0], answer[1]!) : settle(s);
          if (answer) vi.advanceTimersByTime(HABANERO_SPUTA_LOCK_MS);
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
