import { describe, expect, it } from 'vitest';
import {
  hangman,
  hangmanCheckWord,
  hangmanEnds,
  hangmanLetter,
  hangmanPickWord,
  hangmanView,
  HANGMAN_LETTER_SECONDS,
  HANGMAN_OPTIONS,
  HANGMAN_WORD_MAX,
  HANGMAN_WORD_SECONDS,
  type HangmanState,
} from './hangman';
import { HANGMAN_WORDS } from './hangman-words';

const guess = (s: HangmanState, player: string, letters: string) =>
  [...letters].reduce((st, letter) => {
    const check = hangman.checkMove(st, { letter }, player);
    if (!check.ok) throw new Error(check.error);
    return hangman.applyMove(st, check.move, player);
  }, s);

/** Custom mode with the word already written by "a"; "b" guesses. */
const lettersOf = (word: string) => new Set([...word].map(hangmanLetter).filter((l) => l !== null));

const custom = (word: string, options = {}) => {
  const s = hangman.setup(['a', 'b'], { mode: 'custom', ...options });
  const check = hangman.checkMove(s, { word, hint: 'indizio' }, 'a');
  if (!check.ok) throw new Error(check.error);
  return hangman.applyMove(s, check.move, 'a');
};

describe('words', () => {
  it('normalizes letters', () => {
    expect(hangmanLetter('ù')).toBe('U');
    expect(hangmanLetter(' ')).toBeNull();
    expect(hangmanLetter("'")).toBeNull();
    expect(hangmanEnds("L'AMICA")).toEqual(['L', 'A']);
  });

  it('validates typed words', () => {
    expect(hangmanCheckWord('  gatto   nero ', false)).toEqual({ ok: true, word: 'GATTO NERO' });
    expect(hangmanCheckWord('c1ao', false)).toMatchObject({ ok: false });
    expect(hangmanCheckWord('ab', false)).toMatchObject({ ok: false });
    expect(hangmanCheckWord('x'.repeat(31), false)).toMatchObject({ ok: false });
    // First and last letter would give it all away.
    expect(hangmanCheckWord('ABAB', true)).toMatchObject({ ok: false });
    expect(hangmanCheckWord('ANNA', true)).toMatchObject({ ok: true });
  });

  it('has a valid dictionary in every language, with the same categories', () => {
    const categories = Object.keys(HANGMAN_WORDS.it).sort();
    for (const words of Object.values(HANGMAN_WORDS)) {
      expect(Object.keys(words).sort()).toEqual(categories);
      for (const word of Object.values(words).flat()) {
        expect(hangmanCheckWord(word, false)).toEqual({ ok: true, word });
      }
      for (const list of Object.values<readonly string[]>(words)) {
        expect(list.length).toBeGreaterThanOrEqual(100);
        // Folded like the guesses, so 'CAFÈ' and 'CAFE' count as the same word.
        const folded = list.map((w) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
        expect(new Set(folded).size).toBe(list.length);
      }
    }
  });

  it('picks from the chosen language', () => {
    for (let i = 0; i < 20; i++) {
      expect(HANGMAN_WORDS.es.cibi).toContain(hangmanPickWord('cibi', false, 'es').word);
    }
    const s = hangman.setup(['a', 'b'], { mode: 'system', category: 'film', lang: 'en' });
    expect(s.lang).toBe('en');
    expect(HANGMAN_WORDS.en.film).toContain(s.word);
    expect(hangman.setup(['a', 'b'], { mode: 'system', lang: 'xx' }).lang).toBe('it');
  });

  it('states the right limits in the texts', () => {
    const timer = HANGMAN_OPTIONS.find((o) => o.id === 'timer')!.choices!;
    expect(timer.find((c) => c.value === 'letter')!.label).toContain(`${HANGMAN_LETTER_SECONDS} secondi`);
    expect(timer.find((c) => c.value === 'word')!.label).toContain(`${HANGMAN_WORD_SECONDS / 60} minuti`);
    expect(hangmanCheckWord('x'.repeat(HANGMAN_WORD_MAX + 1), false)).toEqual({
      ok: false,
      error: `Al massimo ${HANGMAN_WORD_MAX} caratteri`,
    });
  });

  it('picks from the chosen category', () => {
    for (let i = 0; i < 20; i++) {
      const p = hangmanPickWord('sport', true);
      expect(p.category).toBe('sport');
      expect(HANGMAN_WORDS.it.sport).toContain(p.word);
    }
  });
});

describe('custom word', () => {
  it('waits for the setter, then lets only the guesser play', () => {
    const s = hangman.setup(['a', 'b'], { mode: 'custom' });
    expect(hangman.currentPlayer(s)).toBe('a');
    expect(hangman.checkMove(s, { word: 'CIAO' }, 'b')).toMatchObject({ ok: false });
    const g = custom('GATTO');
    expect(hangman.currentPlayer(g)).toBe('b');
    expect(hangman.checkMove(g, { letter: 'A' }, 'a')).toMatchObject({ ok: false });
    expect(hangman.checkMove(g, { letter: 'a' }, 'b')).toMatchObject({ ok: false });
    expect(hangman.checkMove(guess(g, 'b', 'A'), { letter: 'A' }, 'b')).toEqual({
      ok: false,
      error: 'Lettera già usata',
    });
  });

  it('is won by guessing the word', () => {
    const s = guess(custom('GATTO'), 'b', 'ZGATO');
    expect(hangman.result(s)).toEqual({ winners: ['b'] });
    expect(s.boards[0].misses).toBe(1);
  });

  it('is lost at the 6th mistake', () => {
    const s = guess(custom('GATTO'), 'b', 'BCDEF');
    expect(hangman.result(s)).toBeNull();
    expect(hangman.result(guess(s, 'b', 'H'))).toEqual({ winners: ['a'] });
  });

  it('shows the first and last letter with the help', () => {
    const s = custom('GATTO', { showEnds: true });
    expect(s.boards[0].guessed).toEqual(['G', 'O']);
  });

  it('hides the word from the guesser until the end', () => {
    const s = guess(custom("TIRAMISÙ L'ALTRO"), 'b', 'U');
    const v = hangmanView(s, 'b');
    expect(v.word).toBeNull();
    expect(v.boards[0].revealed?.join('')).toBe("Ù '");
    expect(v.boards[0].revealed?.[7]).toBe('Ù');
    expect(hangmanView(s, 'a').word).toBe("TIRAMISÙ L'ALTRO");
    expect(hangmanView(guess(s, 'b', 'TIRAMSLO'), 'b').word).toBe("TIRAMISÙ L'ALTRO");
  });
});

describe('simultaneous challenge', () => {
  const start = () => hangman.setup(['a', 'b'], { mode: 'system', category: 'animali' });

  it('gives both players the same system word', () => {
    const s = start();
    expect(HANGMAN_WORDS.it.animali).toContain(s.word);
    expect(s.boards.map((b) => b.player)).toEqual([0, 1]);
    expect(hangman.currentPlayer(s)).toBeNull();
  });

  it('is won by the first to find the word', () => {
    const s = start();
    const letters = [...lettersOf(s.word!)].join('');
    expect(hangman.result(guess(s, 'b', letters))).toEqual({ winners: ['b'] });
  });

  it('is won by the other player when one is hanged', () => {
    const s = start();
    const wrong = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
      .split('')
      .filter((l) => !lettersOf(s.word!).has(l))
      .slice(0, 6)
      .join('');
    expect(hangman.result(guess(s, 'a', wrong))).toEqual({ winners: ['b'] });
  });

  it("hides the opponent's letters until the end", () => {
    const s = guess(start(), 'a', 'E');
    const v = hangmanView(s, 'b');
    expect(v.boards[0].revealed).toBeNull();
    expect(v.boards[0].guessed).toBeNull();
    expect(v.boards[1].revealed).not.toBeNull();
    expect(hangmanView(s, null).boards.every((b) => b.revealed === null)).toBe(true);
    const over = hangmanView({ ...s, winners: [] }, 'b');
    expect(over.boards[0].revealed).not.toBeNull();
  });

  it('shows a category the player chose themselves, right away', () => {
    // "Animali" is what the player picked: no new information, so no reason to hide it.
    const v = hangmanView(start(), 'b');
    expect(v.category).toBe('Animali');
  });

  it('hides the category picked from "Tutte" until the end: it would narrow the search', () => {
    const s = hangman.setup(['a', 'b'], { mode: 'system', category: 'tutte' });
    expect(hangmanView(s, 'b').category).toBeNull();
    const over = hangmanView({ ...s, winners: [] }, 'b');
    expect(over.category).not.toBeNull();
  });
});

describe('time limits', () => {
  it('counts a letter not chosen in time as a mistake', () => {
    const s = hangman.setup(['a', 'b'], { mode: 'system', timer: 'letter' });
    const at = hangman.deadline!(s)!;
    expect(hangman.expire!(s, at - 1)).toEqual(s);
    const late = hangman.expire!(s, at);
    expect(late.boards.map((b) => b.misses)).toEqual([1, 1]);
    expect(hangman.deadline!(late)).toBe(at + HANGMAN_LETTER_SECONDS * 1000);
  });

  it('ends the hand when the time for the word runs out', () => {
    const sys = hangman.setup(['a', 'b'], { mode: 'system', timer: 'word' });
    expect(hangman.result(hangman.expire!(sys, hangman.deadline!(sys)!))).toEqual({ winners: [] });
    const cus = custom('GATTO', { timer: 'word' });
    const out = hangman.expire!(cus, hangman.deadline!(cus)!);
    expect(hangman.result(out)).toEqual({ winners: ['a'] });
    expect(out.timedOut).toBe(true);
  });

  it('lets the system pick the word if the setter takes too long', () => {
    const s = hangman.setup(['a', 'b'], { mode: 'custom', timer: 'letter' });
    const picked = hangman.expire!(s, hangman.deadline!(s)!);
    expect(picked.word).not.toBeNull();
    expect(picked.boards[0].deadline).not.toBeNull();
  });

  it('has no deadline without a timer', () => {
    expect(hangman.deadline!(hangman.setup(['a', 'b'], {}))).toBeNull();
  });
});
