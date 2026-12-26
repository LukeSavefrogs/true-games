import { describe, expect, it } from 'vitest';
import {
  PAPERSECRETS_REVEAL_IDLE_MS,
  PAPERSECRETS_STEPS,
  PAPERSECRETS_TEXT_MAX,
  papersecrets,
  paperSecretsCleanText,
  paperSecretsSheet,
  paperSecretsView,
  type PaperSecretsMove,
  type PaperSecretsState,
} from './papersecrets';
import { PAPERSECRETS_FILLERS } from './papersecrets-fillers';

const PLAYERS = ['a', 'b', 'c'];

function play(s: PaperSecretsState, raw: unknown, player: string): PaperSecretsState {
  const check = papersecrets.checkMove(s, raw, player);
  if (!check.ok) throw new Error(check.error);
  return papersecrets.applyMove(s, check.move as PaperSecretsMove, player);
}

/** Everyone answers the current question with `<player><step>`. */
function answerAll(s: PaperSecretsState): PaperSecretsState {
  for (const p of s.players) s = play(s, { round: s.round, step: s.step, text: `${p}${s.step}` }, p);
  return s;
}

function toReveal(s: PaperSecretsState): PaperSecretsState {
  for (let q = 0; q < PAPERSECRETS_STEPS.length; q++) s = answerAll(s);
  return s;
}

describe('papersecrets', () => {
  it('passes each sheet to the next seat at every question', () => {
    expect(paperSecretsSheet(0, 0, 3)).toBe(0);
    expect(paperSecretsSheet(0, 1, 3)).toBe(1);
    expect(paperSecretsSheet(2, 1, 3)).toBe(0);
    // With fewer players than questions, a sheet comes back around.
    expect(paperSecretsSheet(1, 2, 2)).toBe(1);
  });

  it('writes every question of every sheet, each by the player it reached', () => {
    const s = toReveal(papersecrets.setup(PLAYERS, { rounds: '1' }, 'b'));
    expect(s.phase).toBe('reveal');
    expect(s.host).toBe(1);
    // The reveal shuffles them: the first line tells whose sheet it is.
    expect(s.sheets[0].map((lines) => lines[0]!.author).sort()).toEqual([0, 1, 2]);
    for (const lines of s.sheets[0])
      lines.forEach((line, q) => {
        const author = (lines[0]!.author - q + 3 * PAPERSECRETS_STEPS.length) % 3;
        expect(line).toEqual({ author, text: `${PLAYERS[author]}${q}` });
      });
  });

  it('shows no answer to anyone while the sheets are folded', () => {
    let s = papersecrets.setup(PLAYERS);
    s = answerAll(s);
    s = play(s, { round: 0, step: 1, text: 'segreto' }, 'a');
    const view = paperSecretsView(s, 'b');
    expect(JSON.stringify(view)).not.toContain('segreto');
    expect(JSON.stringify(view)).not.toContain('a0');
    expect(view.ready).toEqual([true, false, false]);
    expect(view.shown).toBeNull();
    expect(view.sheets).toBeNull();
  });

  it('refuses empty, late, repeated and foreign answers', () => {
    const s = papersecrets.setup(PLAYERS);
    expect(papersecrets.checkMove(s, { round: 0, step: 0, text: '   ' }, 'a').ok).toBe(false);
    expect(papersecrets.checkMove(s, { round: 0, step: 1, text: 'x' }, 'a').ok).toBe(false);
    expect(papersecrets.checkMove(s, { round: 0, step: 0, text: 'x' }, 'z').ok).toBe(false);
    const after = play(s, { round: 0, step: 0, text: 'x' }, 'a');
    expect(papersecrets.checkMove(after, { round: 0, step: 0, text: 'y' }, 'a').ok).toBe(false);
  });

  it('lets a player change their answer until everyone has sent theirs', () => {
    const edit = { round: 0, step: 0, edit: true };
    let s = papersecrets.setup(PLAYERS);
    expect(papersecrets.checkMove(s, edit, 'a').ok).toBe(false);
    s = play(s, { round: 0, step: 0, text: 'first' }, 'a');
    s = play(s, { round: 0, step: 0, text: 'b0' }, 'b');
    s = play(s, edit, 'a');
    // A double tap changes nothing.
    expect(play(s, edit, 'a')).toEqual(s);
    expect(paperSecretsView(s, 'a')).toMatchObject({ mine: 'first', ready: [false, true, false] });
    expect(paperSecretsView(s, 'b').mine).toBe('b0');
    expect(paperSecretsView(s, null).mine).toBeNull();
    // The question waits for whoever is changing their answer.
    s = play(s, { round: 0, step: 0, text: 'c0' }, 'c');
    expect(s.step).toBe(0);
    s = play(s, { round: 0, step: 0, text: 'second' }, 'a');
    expect(s.step).toBe(1);
    expect(s.sheets[0][0][0]).toEqual({ author: 0, text: 'second' });
    const late = { ok: false, error: 'Too late to change your answer' };
    expect(papersecrets.checkMove(s, edit, 'a')).toEqual(late);
    const last = { round: 0, step: PAPERSECRETS_STEPS.length - 1, edit: true };
    expect(papersecrets.checkMove(toReveal(papersecrets.setup(PLAYERS)), last, 'a')).toEqual(late);
  });

  it('keeps the answer sent if the time ends while its author changes it', () => {
    let s = papersecrets.setup(PLAYERS);
    s = play(s, { round: 0, step: 0, text: 'first' }, 'a');
    s = play(s, { round: 0, step: 0, edit: true }, 'a');
    s = papersecrets.expire!(s, papersecrets.deadline!(s)!);
    expect(s.step).toBe(1);
    expect(s.sheets[0][0][0]).toEqual({ author: 0, text: 'first' });
  });

  it('cleans the answers', () => {
    expect(paperSecretsCleanText('  un \n gatto\t ')).toBe('un gatto');
    expect(paperSecretsCleanText('x'.repeat(200))).toHaveLength(PAPERSECRETS_TEXT_MAX);
  });

  it('lets only the host unfold the sheets, then starts the next round', () => {
    let s = toReveal(papersecrets.setup(PLAYERS, { rounds: '2' }, 'a'));
    const nav = (s: PaperSecretsState, dir: 'next' | 'prev') => ({ nav: dir, round: s.round, shown: s.shown });
    expect(papersecrets.checkMove(s, nav(s, 'next'), 'b').ok).toBe(false);
    expect(papersecrets.checkMove(s, nav(s, 'prev'), 'a').ok).toBe(false);
    const stale = nav(s, 'next');
    s = play(s, nav(s, 'next'), 'a');
    expect(paperSecretsView(s, 'b').shown?.sheet).toBe(1);
    // A second click on the same sheet doesn't skip a story.
    expect(papersecrets.checkMove(s, stale, 'a').ok).toBe(false);
    s = play(s, nav(s, 'prev'), 'a');
    for (let i = 0; i < 3; i++) s = play(s, nav(s, 'next'), 'a');
    expect(s).toMatchObject({ phase: 'play', round: 1, step: 0 });
    expect(papersecrets.result(s)).toBeNull();
    s = toReveal(s);
    for (let i = 0; i < 3; i++) s = play(s, nav(s, 'next'), 'a');
    expect(s.phase).toBe('over');
    expect(papersecrets.result(s)).toEqual({ winners: [] });
    expect(paperSecretsView(s, 'c').sheets).toHaveLength(2);
  });

  it('reveals the sheets in random order, that then stays the same', () => {
    const first = () => toReveal(papersecrets.setup(PLAYERS)).sheets[0][0][0]!.author;
    expect(new Set(Array.from({ length: 100 }, first)).size).toBe(3);
    const s = toReveal(papersecrets.setup(PLAYERS));
    expect(play(s, { nav: 'next', round: 0, shown: 0 }, 'a').sheets).toEqual(s.sheets);
  });

  it('hides the authors from everyone until the host shows them', () => {
    let s = toReveal(papersecrets.setup(PLAYERS, {}, 'a'));
    const authors = (s: PaperSecretsState) => paperSecretsView(s, 'b').shown!.lines.map((l) => l.author);
    expect(authors(s).every((a) => a === undefined)).toBe(true);
    expect(papersecrets.checkMove(s, { names: true }, 'b').ok).toBe(false);
    s = play(s, { names: true }, 'a');
    expect(authors(s)).toEqual(s.sheets[0][0].map((line) => line!.author));
    s = play(s, { names: false }, 'a');
    for (let i = 0; i < 3; i++) s = play(s, { nav: 'next', round: s.round, shown: s.shown }, 'a');
    // The stories to read again stay as the host left them.
    expect(JSON.stringify(paperSecretsView(s, 'a').sheets)).not.toContain('author');
    expect(paperSecretsView({ ...s, names: true }, 'b').sheets![0][0][0].author).toBe(s.sheets[0][0][0]!.author);
  });

  it('answers for whoever runs out of time, in the language of the room', () => {
    let s = papersecrets.setup(PLAYERS, { lang: 'en' });
    s = play(s, { round: 0, step: 0, text: 'mine' }, 'a');
    s = papersecrets.expire!(s, papersecrets.deadline!(s)!);
    expect(s.step).toBe(1);
    expect(s.sheets[0][0][0]).toEqual({ author: 0, text: 'mine' });
    for (const sheet of [1, 2]) {
      const line = s.sheets[0][sheet][0]!;
      expect(line.auto).toBe(true);
      expect(PAPERSECRETS_FILLERS.en[0]).toContain(line.text);
    }
  });

  it('moves the reveal on by itself when the host is away', () => {
    let s = toReveal(papersecrets.setup(PLAYERS));
    const start = s.deadline - PAPERSECRETS_REVEAL_IDLE_MS;
    expect(papersecrets.expire!(s, start + 1000)).toBe(s);
    for (let i = 0; i < 3; i++) s = papersecrets.expire!(s, papersecrets.deadline!(s)!);
    expect(s.phase).toBe('over');
  });

  it('has an automatic answer for every question in every language', () => {
    for (const lists of Object.values(PAPERSECRETS_FILLERS)) {
      expect(lists).toHaveLength(PAPERSECRETS_STEPS.length);
      for (const list of lists) {
        expect(list.length).toBeGreaterThan(0);
        for (const text of list) expect(text.length).toBeLessThanOrEqual(PAPERSECRETS_TEXT_MAX);
      }
    }
  });
});
