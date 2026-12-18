import { describe, expect, it, vi } from 'vitest';
import { cleanOptions } from '../game';
import {
  memory,
  memoryCpuMove,
  memoryDeal,
  memoryRemember,
  memoryView,
  MEMORY_OPTIONS,
  MEMORY_REVEAL_MS,
  MEMORY_SIZES,
  MEMORY_SYMBOLS,
  MEMORY_TURN_SECONDS,
  type MemoryState,
} from './memory';

const setup = (options: Record<string, string> = {}) => memory.setup(['a', 'b'], cleanOptions(MEMORY_OPTIONS, options));

/** A 4×4 game with known cards: pairs side by side (0 0 1 1 / 2 2 3 3 …). */
const known = (options: Record<string, string> = {}): MemoryState => {
  const s = setup(options);
  return { ...s, cards: s.cards.map((_, i) => Math.floor(i / 2)) };
};

const play = (s: MemoryState, ...cells: number[]) =>
  cells.reduce((st, cell) => {
    const player = memory.currentPlayer(st)!;
    const check = memory.checkMove(st, { cell }, player);
    if (!check.ok) throw new Error(check.error);
    return memory.applyMove(st, check.move, player);
  }, s);

describe('memory', () => {
  it('deals pairs of pictures from the theme', () => {
    for (const pairs of [8, 18, 24]) {
      const cards = memoryDeal(pairs);
      expect(cards).toHaveLength(pairs * 2);
      const counts = new Map<number, number>();
      for (const c of cards) counts.set(c, (counts.get(c) ?? 0) + 1);
      expect(counts.size).toBe(pairs);
      for (const [c, n] of counts) {
        expect(n).toBe(2);
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThan(MEMORY_SYMBOLS);
      }
    }
  });

  it('uses the chosen grid, theme and rules', () => {
    for (const [size, [cols, rows]] of Object.entries(MEMORY_SIZES)) {
      const s = setup({ size });
      expect([s.cols, s.rows, s.cards.length]).toEqual([cols, rows, cols * rows]);
    }
    const s = setup();
    expect([s.cols, s.rows, s.theme, s.turns, s.timer]).toEqual([4, 4, 'animals', 'extra', 'none']);
    expect(setup({ theme: 'flags', turns: 'alternate' })).toMatchObject({ theme: 'flags', turns: 'alternate' });
    expect(memory.currentPlayer(s)).toBe('a');
    expect(memory.deadline!(s)).toBeNull();
  });

  it('labels the options with the right numbers', () => {
    const label = (id: string, value: string) =>
      MEMORY_OPTIONS.find((o) => o.id === id)!.choices!.find((c) => c.value === value)!.label;
    for (const [value, [c, r]] of Object.entries(MEMORY_SIZES)) {
      expect(label('size', value)).toContain(`${c}×${r}, ${(c * r) / 2} coppie`);
    }
    expect(label('timer', 'turn15')).toContain(`${MEMORY_TURN_SECONDS.turn15} secondi`);
    expect(label('timer', 'turn30')).toContain(`${MEMORY_TURN_SECONDS.turn30} secondi`);
  });

  it('keeps the turn after a pair in the classic rules', () => {
    const s = play(known(), 0, 1);
    expect(s.owner[0]).toBe(0);
    expect(s.owner[1]).toBe(0);
    expect(s.scores).toEqual([1, 0]);
    expect(s.last).toEqual({ cells: [0, 1], seat: 0, match: true });
    expect(memory.currentPlayer(s)).toBe('a');
  });

  it('passes the turn after a pair with alternate turns', () => {
    const s = play(known({ turns: 'alternate' }), 0, 1);
    expect(s.scores).toEqual([1, 0]);
    expect(memory.currentPlayer(s)).toBe('b');
  });

  it('passes the turn after a miss, leaving the cards on the table', () => {
    const s = play(known(), 0, 2);
    expect(s.owner.every((o) => o === null)).toBe(true);
    expect(s.last).toEqual({ cells: [0, 2], seat: 0, match: false });
    expect(memory.currentPlayer(s)).toBe('b');
  });

  it('rejects found cards, the card already turned and other turns', () => {
    const s = play(known(), 0, 1, 2);
    expect(memory.checkMove(s, { cell: 0 }, 'a')).toMatchObject({ ok: false });
    expect(memory.checkMove(s, { cell: 2 }, 'a')).toMatchObject({ ok: false });
    expect(memory.checkMove(s, { cell: 3 }, 'b')).toMatchObject({ ok: false });
    expect(memory.checkMove(s, { cell: 16 }, 'a')).toMatchObject({ ok: false });
    expect(memory.checkMove(s, { cell: 1.5 }, 'a')).toMatchObject({ ok: false });
    expect(memory.checkMove(s, null, 'a')).toMatchObject({ ok: false });
    expect(memory.checkMove(s, { cell: 3 }, 'a')).toEqual({ ok: true, move: { cell: 3 } });
  });

  it('ends when every pair is found: most pairs wins, same number is a draw', () => {
    // a takes 4 pairs, then misses: b takes the other 4.
    let s = play(known(), 0, 1, 2, 3, 4, 5, 6, 7, 8, 10);
    expect(memory.currentPlayer(s)).toBe('b');
    s = play(s, 8, 9, 10, 11, 12, 13, 14, 15);
    expect(s.scores).toEqual([4, 4]);
    expect(memory.result(s)).toEqual({ winners: [] });
    expect(memory.currentPlayer(s)).toBeNull();

    s = play(known(), 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12);
    s = play(s, 10, 11, 12, 13, 14, 15);
    expect(memory.result(s)).toEqual({ winners: ['a'] });
  });

  it('hides the cards face down from the players', () => {
    let s = known();
    let v = memoryView(s);
    expect(v.cards.every((c) => c === null)).toBe(true);
    s = play(s, 0);
    expect(memoryView(s).cards.filter((c) => c !== null)).toEqual([0]);
    s = play(s, 2);
    v = memoryView(s);
    // The missed pair stays visible until the next card is turned.
    expect(v.cards[0]).toBe(0);
    expect(v.cards[2]).toBe(1);
    s = play(s, 4);
    v = memoryView(s);
    expect([v.cards[0], v.cards[2], v.cards[4]]).toEqual([null, null, 2]);
    // Found cards stay visible.
    s = play(s, 5);
    expect(memoryView(s).cards[5]).toBe(2);
    expect(JSON.stringify(memory.playerView!(known(), 'a'))).not.toContain('"cards":[0');
  });

  it('passes the turn when the time runs out', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_000_000);
      let s = setup({ timer: 'turn15' });
      expect(memory.deadline!(s)).toBe(1_000_000 + MEMORY_TURN_SECONDS.turn15 * 1000);
      s = { ...s, cards: s.cards.map((_, i) => Math.floor(i / 2)) };
      s = play(s, 0);
      expect(memory.expire!(s, 1_000_000 + 1000)).toBe(s);
      const out = memory.expire!(s, memory.deadline!(s)!);
      expect(out.flipped).toEqual([]);
      expect(out.auto).toBe(true);
      expect(memory.currentPlayer(out)).toBe('b');
      // After an attempt, the time counts from the end of the reveal.
      vi.setSystemTime(2_000_000);
      const next = play(out, 0, 1);
      expect(memory.deadline!(next)).toBe(2_000_000 + MEMORY_REVEAL_MS + MEMORY_TURN_SECONDS.turn15 * 1000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('hides a missed pair again once it has been shown', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_000_000);
      const s = play(known(), 0, 2);
      expect(memory.deadline!(s)).toBe(1_000_000 + MEMORY_REVEAL_MS);
      expect(memory.expire!(s, 1_000_000 + 100)).toBe(s);
      const hidden = memory.expire!(s, 1_000_000 + MEMORY_REVEAL_MS);
      expect(memoryView(hidden).cards.every((c) => c === null)).toBe(true);
      expect(memory.currentPlayer(hidden)).toBe('b');
      expect(memory.deadline!(hidden)).toBeNull();
      // With a turn timer, the reveal comes first, then the turn's own limit.
      const timed = play(known({ timer: 'turn15' }), 0, 2);
      const shown = memory.expire!(timed, memory.deadline!(timed)!);
      expect(shown.last).toBeNull();
      expect(memory.deadline!(shown)).toBe(1_000_000 + MEMORY_REVEAL_MS + MEMORY_TURN_SECONDS.turn15 * 1000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('remembers what it sees and plays the pairs it knows', () => {
    const s = play(known(), 0, 2);
    const v = memoryView(s);
    const recall = memoryRemember(new Map(), v, 1);
    expect([...recall]).toEqual([
      [0, 0],
      [2, 1],
    ]);
    expect(memoryRemember(new Map(), v, 0).size).toBe(0);
    // Knows card 3 (picture 1) too: takes the pair 2–3.
    const more = new Map(recall).set(3, 1);
    expect(memoryCpuMove({ ...v, flipped: [] }, more)).toBe(2);
    // Second card: the twin of the one just turned.
    const turned = memoryView(play(s, 1));
    expect(memoryCpuMove(turned, recall)).toBe(0);
    // Nothing useful: a card it hasn't seen.
    for (let i = 0; i < 20; i++) expect([0, 2]).not.toContain(memoryCpuMove({ ...v, flipped: [] }, recall));
    // Found cards are forgotten.
    const found = memoryView(play(known(), 0, 1));
    expect(memoryRemember(new Map([[0, 0]]), found, 1).has(0)).toBe(false);
  });
});
