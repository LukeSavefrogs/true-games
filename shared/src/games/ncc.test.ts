import { describe, expect, it } from 'vitest';
import { defaultOptions } from '../game';
import {
  ncc,
  NCC_BASE,
  NCC_CATEGORIES,
  NCC_LETTERS,
  NCC_OPTIONS,
  NCC_REVIEW_SECONDS,
  NCC_STOP_SECONDS,
  nccCheck,
  nccCpuAnswers,
  nccLetters,
  nccScore,
  nccView,
  nccWordsFor,
  type NccAnswers,
  type NccState,
} from './ncc';
import { NCC_WORDS } from './ncc-words';

const setup = (options = {}) => ncc.setup(['a', 'b'], { ...defaultOptions(NCC_OPTIONS), ...options });

function move(s: NccState, m: unknown, player: string) {
  const check = ncc.checkMove(s, m, player);
  if (!check.ok) throw new Error(check.error);
  return ncc.applyMove(s, check.move, player);
}

/** Both hand in their words: the round is scored. */
const handIn = (s: NccState, a: NccAnswers, b: NccAnswers) =>
  move(move(s, { answers: a, done: true }, 'a'), { answers: b, done: true }, 'b');

describe('dictionary', () => {
  it('checks the letter and the category, ignoring case, accents and spaces', () => {
    expect(nccCheck('animali', 'cane', 'C').valid).toBe(true);
    expect(nccCheck('animali', '  CANE ', 'C').valid).toBe(true);
    expect(nccCheck('animali', 'cane', 'G').valid).toBe(false);
    expect(nccCheck('citta', 'cane', 'C').valid).toBe(false);
    expect(nccCheck('animali', 'colibri', 'C').valid).toBe(true);
    expect(nccCheck('citta', 'newyork', 'N').valid).toBe(true);
    expect(nccCheck('citta', "l'aquila", 'L').valid).toBe(true);
    expect(nccCheck('cose', 'xyzzy', 'X').valid).toBe(false);
    expect(nccCheck('cose', '', 'A').valid).toBe(false);
  });

  it('accepts famous people by full name or surname, as the same entry', () => {
    const full = nccCheck('vip', 'Dante Alighieri', 'D');
    expect(full.valid).toBe(true);
    expect(nccCheck('vip', 'Alighieri', 'D').valid).toBe(false);
    expect(nccCheck('vip', 'Alighieri', 'A')).toEqual({ valid: true, key: full.key });
    expect(nccCheck('vip', 'Van Gogh', 'V').valid).toBe(true);
  });

  it('has every word written once in its category', () => {
    for (const c of NCC_CATEGORIES) {
      expect(NCC_WORDS[c].length).toBeGreaterThan(80);
      for (const w of NCC_WORDS[c]) expect(nccCheck(c, w, w.normalize('NFD')[0].toUpperCase()).valid).toBe(true);
    }
  });

  it('draws letters with words in every chosen category', () => {
    const all = nccLetters(NCC_CATEGORIES);
    expect(all.length).toBeGreaterThanOrEqual(7);
    expect(all).not.toContain('H');
    for (const l of all) for (const c of NCC_CATEGORIES) expect(nccWordsFor(c, l).length).toBeGreaterThanOrEqual(2);
    expect(nccLetters(NCC_BASE).length).toBeGreaterThan(all.length);
  });
});

describe('scoring', () => {
  it('gives 10 for a word written by one player, 5 if both wrote it, 0 if not valid', () => {
    const cells = nccScore(['nomi', 'animali', 'citta', 'cose'], 'M', [
      { nomi: 'Marco', animali: 'mucca', citta: 'Mosca', cose: 'martello' },
      { nomi: 'Maria', animali: 'Mucca', citta: 'Pisa', cose: '' },
    ]);
    expect(cells[0].map((c) => c.points)).toEqual([10, 5, 10, 10]);
    expect(cells[1].map((c) => c.points)).toEqual([10, 5, 0, 0]);
    expect(cells[1][2]).toEqual({ answer: 'Pisa', valid: false, points: 0 });
  });

  it('counts a surname and the full name of the same person as the same word', () => {
    const cells = nccScore(['vip'], 'V', [{ vip: 'Verdi' }, { vip: 'Giuseppe Verdi' }]);
    // "Giuseppe Verdi" doesn't start with V: only the surname is valid here.
    expect(cells.map((p) => p[0].points)).toEqual([10, 0]);
    const same = nccScore(['vip'], 'V', [{ vip: 'Verdi' }, { vip: 'verdi' }]);
    expect(same.map((p) => p[0].points)).toEqual([5, 5]);
  });
});

describe('options', () => {
  it('defaults to 5 rounds of 60 seconds with the four classic categories, without STOP', () => {
    const s = setup();
    expect(s.rounds).toBe(5);
    expect(s.seconds).toBe(60);
    expect(s.categories).toEqual(NCC_BASE);
    expect(s.stop).toBe(false);
    expect(s.phase).toBe('play');
    expect(NCC_LETTERS).toContain(s.letter);
    expect(s.deadline! - Date.now()).toBeGreaterThan(59_000);
  });

  it('takes the chosen time, rounds and categories', () => {
    const s = setup({ seconds: '30', rounds: '3', cat_cose: false, cat_vip: true, cat_colori: true, stop: true });
    expect(s.seconds).toBe(30);
    expect(s.rounds).toBe(3);
    expect(s.categories).toEqual(['nomi', 'citta', 'animali', 'vip', 'colori']);
    expect(s.stop).toBe(true);
  });

  it('falls back to the classic categories when none is chosen', () => {
    const none = Object.fromEntries(NCC_CATEGORIES.map((c) => [`cat_${c}`, false]));
    expect(setup(none).categories).toEqual(NCC_BASE);
  });

  it('describes the STOP option with the right number of seconds', () => {
    expect(NCC_OPTIONS.find((o) => o.id === 'stop')!.description).toContain(`${NCC_STOP_SECONDS} secondi`);
  });
});

describe('rounds', () => {
  it('keeps the words secret until the round ends', () => {
    const s = move(setup(), { answers: { nomi: 'Zorro' } }, 'a');
    const theirs = nccView(s, 'b');
    expect(theirs.filled).toEqual([1, 0]);
    expect(JSON.stringify(theirs)).not.toContain('Zorro');
    expect(nccView(s, 'a').mine).toEqual({ nomi: 'Zorro' });
    expect(nccView(s, null).mine).toEqual({});
  });

  it('lets a player change the words until they hand them in', () => {
    let s = move(setup(), { answers: { nomi: 'x' } }, 'a');
    s = move(s, { answers: { nomi: 'y', cose: 'z' }, done: true }, 'a');
    expect(s.answers[0]).toEqual({ nomi: 'y', cose: 'z' });
    expect(ncc.checkMove(s, { answers: {} }, 'a').ok).toBe(false);
    expect(s.phase).toBe('play');
  });

  it('rejects malformed answers and strangers', () => {
    const s = setup();
    expect(ncc.checkMove(s, { answers: { vip: 'x' } }, 'a').ok).toBe(false);
    expect(ncc.checkMove(s, { answers: { nomi: 3 } }, 'a').ok).toBe(false);
    expect(ncc.checkMove(s, { answers: { nomi: 'x'.repeat(41) } }, 'a').ok).toBe(false);
    expect(ncc.checkMove(s, { answers: [] }, 'a').ok).toBe(false);
    expect(ncc.checkMove(s, null, 'a').ok).toBe(false);
    expect(ncc.checkMove(s, { answers: {} }, 'c').ok).toBe(false);
    expect(ncc.checkMove(s, { next: true }, 'a').ok).toBe(false);
  });

  it('ends the round when both are done, then waits for both before the next letter', () => {
    let s = setup({ rounds: '3' });
    const first = s.letter;
    s = handIn(s, { nomi: 'x' }, {});
    expect(s.phase).toBe('review');
    expect(s.history).toHaveLength(1);
    expect(s.deadline! - Date.now()).toBeGreaterThan((NCC_REVIEW_SECONDS - 1) * 1000);
    expect(nccView(s, 'b').history[0].cells[0][0].answer).toBe('x');
    s = move(s, { next: true }, 'a');
    expect(s.phase).toBe('review');
    expect(ncc.checkMove(s, { next: true }, 'a').ok).toBe(false);
    s = move(s, { next: true }, 'b');
    expect(s.phase).toBe('play');
    expect(s.letter).not.toBe(first);
    expect(s.answers).toEqual([{}, {}]);
  });

  it('scores the words written when time runs out, then moves on by itself', () => {
    let s = setup();
    const word = nccWordsFor('animali', s.letter)[0];
    s = move(s, { answers: { animali: word } }, 'a');
    expect(ncc.expire!(s, s.deadline! - 1)).toBe(s);
    s = ncc.expire!(s, s.deadline!);
    expect(s.phase).toBe('review');
    expect(s.totals).toEqual([10, 0]);
    s = ncc.expire!(s, s.deadline!);
    expect(s.phase).toBe('play');
  });

  it('never repeats a letter and ends after the chosen rounds', () => {
    let s = setup({ rounds: '7', cat_mestieri: true, cat_cibi: true, cat_vip: true, cat_colori: true });
    const letters = [s.letter];
    const timeUp = (st: NccState) => ncc.expire!(st, st.deadline!);
    for (let i = 0; i < 6; i++) {
      s = timeUp(timeUp(s));
      letters.push(s.letter);
    }
    expect(new Set(letters).size).toBe(7);
    expect(ncc.result(s)).toBeNull();
    s = ncc.expire!(s, s.deadline!);
    expect(s.phase).toBe('over');
    expect(ncc.deadline!(s)).toBeNull();
    expect(ncc.result(s)).toEqual({ winners: [] });
    expect(ncc.checkMove(s, { next: true }, 'a').ok).toBe(false);
  });

  it('the one with more points wins', () => {
    let s = setup({ rounds: '3' });
    for (let i = 0; i < 3; i++) {
      const word = nccWordsFor('nomi', s.letter)[0];
      s = handIn(s, { nomi: word }, { nomi: i === 0 ? word : '' });
      if (i < 2) s = move(move(s, { next: true }, 'a'), { next: true }, 'b');
    }
    expect(s.totals).toEqual([25, 5]);
    expect(ncc.result(s)).toEqual({ winners: ['a'] });
  });
});

describe('STOP', () => {
  const full = (s: NccState) => Object.fromEntries(s.categories.map((c) => [c, nccWordsFor(c, s.letter)[0]]));

  it('is refused without the option or with empty categories', () => {
    const off = setup();
    expect(ncc.checkMove(off, { answers: full(off), stop: true }, 'a').ok).toBe(false);
    const on = setup({ stop: true });
    expect(ncc.checkMove(on, { answers: { nomi: 'x' }, stop: true }, 'a').ok).toBe(false);
  });

  it('hands in the words and leaves the opponent a few seconds', () => {
    let s = setup({ stop: true });
    s = move(s, { answers: full(s), stop: true }, 'a');
    expect(s.done).toEqual([true, false]);
    expect(s.stoppedBy).toBe(0);
    expect(s.deadline! - Date.now()).toBeLessThanOrEqual(NCC_STOP_SECONDS * 1000);
    s = ncc.expire!(s, s.deadline!);
    expect(s.history[0].stoppedBy).toBe(0);
    expect(s.totals[0]).toBe(10 * s.categories.length);
  });

  it('ends the round at once if the opponent had already finished', () => {
    let s = setup({ stop: true });
    s = move(s, { answers: {}, done: true }, 'b');
    s = move(s, { answers: full(s), stop: true }, 'a');
    expect(s.phase).toBe('review');
  });
});

describe('computer', () => {
  it('writes only valid words', () => {
    const s = setup({ cat_mestieri: true, cat_cibi: true, cat_vip: true, cat_colori: true });
    for (let i = 0; i < 20; i++) {
      const answers = nccCpuAnswers(s, 1);
      expect(Object.keys(answers)).toHaveLength(s.categories.length);
      for (const [c, w] of Object.entries(answers)) expect(nccCheck(c as never, w!, s.letter).valid).toBe(true);
    }
  });

  it('plays whole games', () => {
    for (let game = 0; game < 10; game++) {
      let s = setup({ rounds: '7', stop: game % 2 === 0, cat_vip: true });
      while (s.phase !== 'over') {
        if (s.phase === 'review') {
          s = move(move(s, { next: true }, 'b'), { next: true }, 'a');
          continue;
        }
        s = handIn(s, nccCpuAnswers(s), nccCpuAnswers(s));
      }
      expect(s.history).toHaveLength(7);
      expect(s.totals[0] + s.totals[1]).toBeGreaterThan(0);
    }
  });
});
