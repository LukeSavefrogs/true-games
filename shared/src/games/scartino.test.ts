import { describe, expect, it } from 'vitest';
import {
  scartino,
  scartinoCanDraw,
  scartinoCanPlay,
  scartinoCatchable,
  scartinoCpuMove,
  scartinoDeck,
  scartinoPlayable,
  scartinoTwins,
  scartinoView,
  type ScartinoCard,
  type ScartinoFace,
  type ScartinoMove,
  type ScartinoRules,
  type ScartinoState,
} from './scartino';

let nextId = 1000;
const c = (color: number | null, face: ScartinoFace): ScartinoCard => ({ id: nextId++, color, face });

const state = (over: Partial<Omit<ScartinoState, 'rules'>> & { rules?: Partial<ScartinoRules> }): ScartinoState => {
  const players = over.players ?? ['a', 'b', 'c'];
  return {
    hands: players.map(() => []),
    deck: Array.from({ length: 20 }, (_, i) => c(3, i % 10)),
    discard: [c(0, 5)],
    color: 0,
    turn: 0,
    direction: 1,
    drawn: null,
    pending: 0,
    twinFrom: null,
    called: players.map(() => false),
    exposed: players.map(() => false),
    last: null,
    seq: 0,
    winner: null,
    ...over,
    players,
    rules: { freeDraw: false, stacking: false, twinCard: false, specialFinish: false, ...over.rules },
  };
};

const apply = (s: ScartinoState, move: ScartinoMove, player = s.players[s.turn]) => {
  const check = scartino.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return scartino.applyMove(s, check.move, player);
};

describe('scartino deck', () => {
  it('has 108 cards with unique ids', () => {
    const deck = scartinoDeck();
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((x) => x.id)).size).toBe(108);
    expect(deck.filter((x) => x.color === null)).toHaveLength(8);
    expect(deck.filter((x) => x.face === 0)).toHaveLength(4);
    expect(deck.filter((x) => x.face === 'pesca2')).toHaveLength(8);
  });

  it('deals 7 cards each and starts on a number', () => {
    for (let i = 0; i < 20; i++) {
      const s = scartino.setup(['a', 'b', 'c', 'd']);
      expect(s.hands.every((h) => h.length === 7)).toBe(true);
      expect(typeof s.discard[0].face).toBe('number');
      expect(s.color).toBe(s.discard[0].color);
      expect(s.deck.length + s.discard.length + 28).toBe(108);
    }
  });
});

describe('scartinoCanPlay', () => {
  const top = c(0, 5);
  it('matches color, face or wild', () => {
    expect(scartinoCanPlay(c(0, 9), top, 0)).toBe(true);
    expect(scartinoCanPlay(c(2, 5), top, 0)).toBe(true);
    expect(scartinoCanPlay(c(null, 'cambia'), top, 0)).toBe(true);
    expect(scartinoCanPlay(c(2, 9), top, 0)).toBe(false);
    // After a wild the chosen color counts.
    expect(scartinoCanPlay(c(2, 9), c(null, 'cambia'), 2)).toBe(true);
  });
});

describe('scartino turns', () => {
  it('moves clockwise', () => {
    const card = c(0, 7);
    const s = apply(state({ hands: [[card, c(1, 1)], [c(1, 2)], [c(1, 3)]] }), { type: 'play', card: card.id });
    expect(s.turn).toBe(1);
    expect(s.discard.at(-1)).toBe(card);
  });

  it('skips with Salta', () => {
    const card = c(0, 'salta');
    const s = apply(state({ hands: [[card, c(1, 1)], [c(1, 2)], [c(1, 3)]] }), { type: 'play', card: card.id });
    expect(s.turn).toBe(2);
    expect(s.last).toMatchObject({ kind: 'play', victim: 1 });
  });

  it('reverses with Inverti, and replays with two players', () => {
    const card = c(0, 'inverti');
    const s = apply(state({ hands: [[card, c(1, 1)], [c(1, 2)], [c(1, 3)]] }), { type: 'play', card: card.id });
    expect(s.direction).toBe(-1);
    expect(s.turn).toBe(2);
    const two = apply(state({ players: ['a', 'b'], hands: [[card, c(1, 1)], [c(1, 2)]] }), {
      type: 'play',
      card: card.id,
    });
    expect(two.turn).toBe(0);
  });

  it('makes the next player draw 2 and skip with Pesca 2', () => {
    const card = c(0, 'pesca2');
    const s = apply(state({ hands: [[card, c(1, 1)], [c(1, 2)], [c(1, 3)]] }), { type: 'play', card: card.id });
    expect(s.hands[1]).toHaveLength(3);
    expect(s.turn).toBe(2);
  });

  it('requires a color for wild cards', () => {
    const card = c(null, 'cambia4');
    const s = state({ hands: [[card, c(1, 1)], [c(1, 2)], [c(1, 3)]] });
    expect(scartino.checkMove(s, { type: 'play', card: card.id }, 'a')).toEqual({
      ok: false,
      error: 'Scegli un colore',
    });
    const next = apply(s, { type: 'play', card: card.id, color: 2 });
    expect(next.color).toBe(2);
    expect(next.hands[1]).toHaveLength(5);
    expect(next.turn).toBe(2);
  });

  it('rejects cards that do not match', () => {
    const card = c(1, 1);
    const s = state({ hands: [[card], [], []] });
    expect(scartino.checkMove(s, { type: 'play', card: card.id }, 'a')).toEqual({
      ok: false,
      error: 'Questa carta non si può scartare',
    });
    expect(scartino.checkMove(s, { type: 'play', card: card.id }, 'b')).toEqual({
      ok: false,
      error: 'Non è il tuo turno',
    });
    expect(scartino.checkMove(s, { type: 'play', card: card.id }, 'z')).toEqual({
      ok: false,
      error: 'Non partecipi a questa partita',
    });
  });
});

describe('scartino drawing', () => {
  it('forbids drawing with a playable card, unless Pesca libera', () => {
    const s = state({ hands: [[c(0, 1)], [], []] });
    expect(scartino.checkMove(s, { type: 'draw' }, 'a')).toEqual({ ok: false, error: 'Hai una carta da giocare' });
    expect(scartino.checkMove({ ...s, rules: { ...s.rules, freeDraw: true } }, { type: 'draw' }, 'a').ok).toBe(true);
  });

  it('lets the player play a playable drawn card, or pass', () => {
    const drawn = c(0, 8);
    let s = apply(state({ hands: [[c(1, 1)], [], []], deck: [drawn] }), { type: 'draw' });
    expect(s.drawn).toBe(drawn.id);
    expect(s.turn).toBe(0);
    expect(scartino.checkMove(s, { type: 'play', card: s.hands[0][0].id }, 'a')).toEqual({
      ok: false,
      error: 'Puoi giocare solo la carta pescata',
    });
    s = apply(s, { type: 'pass' });
    expect(s.turn).toBe(1);
    expect(s.drawn).toBeNull();
  });

  it('passes the turn when the drawn card is not playable', () => {
    const s = apply(state({ hands: [[c(1, 1)], [], []], deck: [c(2, 8)] }), { type: 'draw' });
    expect(s.turn).toBe(1);
    expect(s.hands[0]).toHaveLength(2);
  });

  it('reshuffles the discards into an empty deck', () => {
    const s = apply(state({ hands: [[c(1, 1)], [], []], deck: [], discard: [c(2, 2), c(2, 3), c(0, 5)] }), {
      type: 'draw',
    });
    expect(s.hands[0]).toHaveLength(2);
    expect(s.discard).toHaveLength(1);
    expect(s.deck).toHaveLength(1);
    expect(s.last).toMatchObject({ kind: 'draw', reshuffled: true });
  });
});

describe('scartino stacking', () => {
  it('stacks Pesca 2 and makes whoever does not respond draw the total', () => {
    const p1 = c(0, 'pesca2');
    const p2 = c(1, 'pesca2');
    let s = state({
      rules: { stacking: true },
      hands: [
        [p1, c(1, 1)],
        [p2, c(2, 2)],
        [c(3, 3), c(2, 3)],
      ],
    });
    s = apply(s, { type: 'play', card: p1.id });
    expect(s.pending).toBe(2);
    expect(s.turn).toBe(1);
    // Only another Pesca 2 can answer.
    expect(scartino.checkMove(s, { type: 'play', card: s.hands[1][1].id }, 'b')).toEqual({
      ok: false,
      error: 'Rispondi con la stessa carta o pesca',
    });
    s = apply(s, { type: 'play', card: p2.id });
    expect(s.pending).toBe(4);
    s = apply(s, { type: 'draw' });
    expect(s.hands[2]).toHaveLength(6);
    expect(s.pending).toBe(0);
    expect(s.turn).toBe(0);
  });
});

describe('scartino call and catch', () => {
  it('exposes whoever forgets to call', () => {
    const card = c(0, 7);
    const s = apply(state({ hands: [[card, c(1, 1)], [c(1, 2), c(1, 4)], [c(1, 3)]] }), {
      type: 'play',
      card: card.id,
    });
    expect(s.exposed).toEqual([true, false, false]);
    const v = scartinoView(s, 'c');
    expect(scartinoCatchable(v)).toBe(0);
    const caught = apply(s, { type: 'catch', target: 0 }, 'c');
    expect(caught.hands[0]).toHaveLength(3);
    expect(caught.exposed[0]).toBe(false);
    expect(scartino.checkMove(caught, { type: 'catch', target: 0 }, 'c')).toEqual({
      ok: false,
      error: 'Non puoi coglierlo adesso',
    });
  });

  it('protects whoever calls Scartino!', () => {
    const card = c(0, 7);
    const s = apply(state({ hands: [[card, c(1, 1)], [c(1, 2)], [c(1, 3)]] }), {
      type: 'play',
      card: card.id,
      call: true,
    });
    expect(s.called[0]).toBe(true);
    expect(s.exposed[0]).toBe(false);
  });

  it('allows calling only with one card left', () => {
    const s = state({ hands: [[c(1, 1), c(1, 2), c(1, 3)], [c(1, 4)], []] });
    expect(scartino.checkMove(s, { type: 'call' }, 'a').ok).toBe(false);
    expect(scartino.checkMove(s, { type: 'call' }, 'b').ok).toBe(true);
  });
});

describe('scartino twin card', () => {
  it('lets an identical card be played out of turn', () => {
    const card = c(0, 7);
    const twin = c(0, 7);
    let s = state({ rules: { twinCard: true }, hands: [[card, c(1, 1)], [c(1, 2)], [twin, c(2, 2)]] });
    s = apply(s, { type: 'play', card: card.id });
    expect(scartinoTwins(scartinoView(s, 'c'))).toEqual([twin.id]);
    expect(scartino.checkMove(s, { type: 'twin', card: card.id }, 'a')).toEqual({
      ok: false,
      error: 'Hai appena scartato tu',
    });
    s = apply(s, { type: 'twin', card: twin.id }, 'c');
    expect(s.turn).toBe(0);
    expect(s.last).toMatchObject({ kind: 'play', player: 2, twin: true });
  });

  it('is off by default', () => {
    const s = state({ hands: [[c(1, 1)], [], [c(0, 5)]] });
    expect(scartino.checkMove(s, { type: 'twin', card: s.hands[2][0].id }, 'c')).toEqual({
      ok: false,
      error: 'La carta gemella non è attiva',
    });
  });
});

describe('scartino end', () => {
  it('ends when a hand is empty', () => {
    const card = c(0, 'pesca2');
    const s = apply(state({ rules: { specialFinish: true }, hands: [[card], [c(1, 2)], [c(1, 3)]] }), {
      type: 'play',
      card: card.id,
    });
    expect(s.winner).toBe(0);
    // The last card has no effect.
    expect(s.hands[1]).toHaveLength(1);
    expect(scartino.result(s)).toEqual({ winners: ['a'] });
  });

  it('needs a number as last card by default', () => {
    const card = c(0, 'salta');
    const wild = c(null, 'cambia');
    const s = state({ hands: [[card], [wild], []] });
    expect(scartino.checkMove(s, { type: 'play', card: card.id }, 'a')).toEqual({
      ok: false,
      error: "L'ultima carta deve essere un numero",
    });
    expect(scartinoPlayable(scartinoView(s, 'a'))).toEqual([]);
    expect(scartinoCanDraw(scartinoView(s, 'a'))).toBe(true);
    const after = apply(s, { type: 'draw' });
    expect(after.hands[0]).toHaveLength(2);
    // Wild cards can't close either.
    expect(scartinoPlayable(scartinoView({ ...s, turn: 1 }, 'b'))).toEqual([]);
  });

  it('blocks a special twin as last card by default', () => {
    const twin = c(0, 'salta');
    const s = state({
      rules: { twinCard: true },
      discard: [c(0, 'salta')],
      twinFrom: 0,
      hands: [[c(1, 1)], [twin], []],
    });
    expect(scartinoTwins(scartinoView(s, 'b'))).toEqual([]);
    expect(scartino.checkMove(s, { type: 'twin', card: twin.id }, 'b').ok).toBe(false);
  });
});

describe('scartino views', () => {
  it('hides other hands and the deck', () => {
    const s = scartino.setup(['a', 'b']);
    const v = scartinoView(s, 'a');
    expect(v.hand).toEqual(s.hands[0]);
    expect(v.counts).toEqual([7, 7]);
    expect(v).not.toHaveProperty('deck');
    expect(v).not.toHaveProperty('hands');
    expect(scartinoView(s, null).hand).toEqual([]);
  });

  it('lists the playable cards and when drawing is allowed', () => {
    const ok = c(0, 1);
    const s = state({ hands: [[ok, c(1, 1)], [], []] });
    expect(scartinoPlayable(scartinoView(s, 'a'))).toEqual([ok.id]);
    expect(scartinoCanDraw(scartinoView(s, 'a'))).toBe(false);
    expect(scartinoPlayable(scartinoView(s, 'b'))).toEqual([]);
  });
});

describe('scartino CPU', () => {
  it('draws when it cannot play', () => {
    const s = state({ hands: [[c(1, 1)], [], []] });
    expect(scartinoCpuMove(scartinoView(s, 'a'))).toEqual({ type: 'draw' });
  });

  it('calls Scartino! when it can', () => {
    const card = c(0, 3);
    const s = state({ hands: [[card, c(1, 1)], [], []] });
    expect(scartinoCpuMove(scartinoView(s, 'a'), 0)).toEqual({ type: 'play', card: card.id, call: true });
  });

  it('keeps a drawn number after a lone special card', () => {
    const drawn = c(0, 7);
    const s = state({ drawn: drawn.id, hands: [[c(1, 'salta'), drawn], [], []] });
    expect(scartinoCpuMove(scartinoView(s, 'a'), 0)).toEqual({ type: 'pass' });
  });

  it('keeps a number for last', () => {
    const special = c(0, 'salta');
    const s = state({ hands: [[c(0, 9), special], [c(1, 1), c(1, 2)], []] });
    expect(scartinoCpuMove(scartinoView(s, 'a'), 0)).toEqual({ type: 'play', card: special.id, call: true });
  });
});
