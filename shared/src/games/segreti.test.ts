import { describe, expect, it } from 'vitest';
import {
  SEGRETI_REVEAL_IDLE_MS,
  SEGRETI_STEPS,
  SEGRETI_TEXT_MAX,
  segreti,
  segretiCleanText,
  segretiSheet,
  segretiView,
  type SegretiMove,
  type SegretiState,
} from './segreti';
import { SEGRETI_FILLERS } from './segreti-fillers';

const PLAYERS = ['a', 'b', 'c'];

function play(s: SegretiState, raw: unknown, player: string): SegretiState {
  const check = segreti.checkMove(s, raw, player);
  if (!check.ok) throw new Error(check.error);
  return segreti.applyMove(s, check.move as SegretiMove, player);
}

/** Everyone answers the current question with `<player><step>`. */
function answerAll(s: SegretiState): SegretiState {
  for (const p of s.players) s = play(s, { round: s.round, step: s.step, text: `${p}${s.step}` }, p);
  return s;
}

function toReveal(s: SegretiState): SegretiState {
  for (let q = 0; q < SEGRETI_STEPS.length; q++) s = answerAll(s);
  return s;
}

describe('segreti', () => {
  it('passes each sheet to the next seat at every question', () => {
    expect(segretiSheet(0, 0, 3)).toBe(0);
    expect(segretiSheet(0, 1, 3)).toBe(1);
    expect(segretiSheet(2, 1, 3)).toBe(0);
    // With fewer players than questions, a sheet comes back around.
    expect(segretiSheet(1, 2, 2)).toBe(1);
  });

  it('writes every question of every sheet, each by the player it reached', () => {
    const s = toReveal(segreti.setup(PLAYERS, { rounds: '1' }, 'b'));
    expect(s.phase).toBe('reveal');
    expect(s.host).toBe(1);
    // The reveal shuffles them: the first line tells whose sheet it is.
    expect(s.sheets[0].map((lines) => lines[0]!.author).sort()).toEqual([0, 1, 2]);
    for (const lines of s.sheets[0])
      lines.forEach((line, q) => {
        const author = (lines[0]!.author - q + 3 * SEGRETI_STEPS.length) % 3;
        expect(line).toEqual({ author, text: `${PLAYERS[author]}${q}` });
      });
  });

  it('shows no answer to anyone while the sheets are folded', () => {
    let s = segreti.setup(PLAYERS);
    s = answerAll(s);
    s = play(s, { round: 0, step: 1, text: 'segreto' }, 'a');
    const view = segretiView(s, 'b');
    expect(JSON.stringify(view)).not.toContain('segreto');
    expect(JSON.stringify(view)).not.toContain('a0');
    expect(view.ready).toEqual([true, false, false]);
    expect(view.shown).toBeNull();
    expect(view.sheets).toBeNull();
  });

  it('refuses empty, late, repeated and foreign answers', () => {
    const s = segreti.setup(PLAYERS);
    expect(segreti.checkMove(s, { round: 0, step: 0, text: '   ' }, 'a').ok).toBe(false);
    expect(segreti.checkMove(s, { round: 0, step: 1, text: 'x' }, 'a').ok).toBe(false);
    expect(segreti.checkMove(s, { round: 0, step: 0, text: 'x' }, 'z').ok).toBe(false);
    const after = play(s, { round: 0, step: 0, text: 'x' }, 'a');
    expect(segreti.checkMove(after, { round: 0, step: 0, text: 'y' }, 'a').ok).toBe(false);
  });

  it('cleans the answers', () => {
    expect(segretiCleanText('  un \n gatto\t ')).toBe('un gatto');
    expect(segretiCleanText('x'.repeat(200))).toHaveLength(SEGRETI_TEXT_MAX);
  });

  it('lets only the host unfold the sheets, then starts the next round', () => {
    let s = toReveal(segreti.setup(PLAYERS, { rounds: '2' }, 'a'));
    const nav = (s: SegretiState, dir: 'next' | 'prev') => ({ nav: dir, round: s.round, shown: s.shown });
    expect(segreti.checkMove(s, nav(s, 'next'), 'b').ok).toBe(false);
    expect(segreti.checkMove(s, nav(s, 'prev'), 'a').ok).toBe(false);
    const stale = nav(s, 'next');
    s = play(s, nav(s, 'next'), 'a');
    expect(segretiView(s, 'b').shown?.sheet).toBe(1);
    // A second click on the same sheet doesn't skip a story.
    expect(segreti.checkMove(s, stale, 'a').ok).toBe(false);
    s = play(s, nav(s, 'prev'), 'a');
    for (let i = 0; i < 3; i++) s = play(s, nav(s, 'next'), 'a');
    expect(s).toMatchObject({ phase: 'play', round: 1, step: 0 });
    expect(segreti.result(s)).toBeNull();
    s = toReveal(s);
    for (let i = 0; i < 3; i++) s = play(s, nav(s, 'next'), 'a');
    expect(s.phase).toBe('over');
    expect(segreti.result(s)).toEqual({ winners: [] });
    expect(segretiView(s, 'c').sheets).toHaveLength(2);
  });

  it('reveals the sheets in random order, that then stays the same', () => {
    const first = () => toReveal(segreti.setup(PLAYERS)).sheets[0][0][0]!.author;
    expect(new Set(Array.from({ length: 100 }, first)).size).toBe(3);
    const s = toReveal(segreti.setup(PLAYERS));
    expect(play(s, { nav: 'next', round: 0, shown: 0 }, 'a').sheets).toEqual(s.sheets);
  });

  it('hides the authors from everyone until the host shows them', () => {
    let s = toReveal(segreti.setup(PLAYERS, {}, 'a'));
    const authors = (s: SegretiState) => segretiView(s, 'b').shown!.lines.map((l) => l.author);
    expect(authors(s).every((a) => a === undefined)).toBe(true);
    expect(segreti.checkMove(s, { names: true }, 'b').ok).toBe(false);
    s = play(s, { names: true }, 'a');
    expect(authors(s)).toEqual(s.sheets[0][0].map((line) => line!.author));
    s = play(s, { names: false }, 'a');
    for (let i = 0; i < 3; i++) s = play(s, { nav: 'next', round: s.round, shown: s.shown }, 'a');
    // The stories to read again stay as the host left them.
    expect(JSON.stringify(segretiView(s, 'a').sheets)).not.toContain('author');
    expect(segretiView({ ...s, names: true }, 'b').sheets![0][0][0].author).toBe(s.sheets[0][0][0]!.author);
  });

  it('answers for whoever runs out of time, in the language of the room', () => {
    let s = segreti.setup(PLAYERS, { lang: 'en' });
    s = play(s, { round: 0, step: 0, text: 'mine' }, 'a');
    s = segreti.expire!(s, segreti.deadline!(s)!);
    expect(s.step).toBe(1);
    expect(s.sheets[0][0][0]).toEqual({ author: 0, text: 'mine' });
    for (const sheet of [1, 2]) {
      const line = s.sheets[0][sheet][0]!;
      expect(line.auto).toBe(true);
      expect(SEGRETI_FILLERS.en[0]).toContain(line.text);
    }
  });

  it('moves the reveal on by itself when the host is away', () => {
    let s = toReveal(segreti.setup(PLAYERS));
    const start = s.deadline - SEGRETI_REVEAL_IDLE_MS;
    expect(segreti.expire!(s, start + 1000)).toBe(s);
    for (let i = 0; i < 3; i++) s = segreti.expire!(s, segreti.deadline!(s)!);
    expect(s.phase).toBe('over');
  });

  it('has an automatic answer for every question in every language', () => {
    for (const lists of Object.values(SEGRETI_FILLERS)) {
      expect(lists).toHaveLength(SEGRETI_STEPS.length);
      for (const list of lists) {
        expect(list.length).toBeGreaterThan(0);
        for (const text of list) expect(text.length).toBeLessThanOrEqual(SEGRETI_TEXT_MAX);
      }
    }
  });
});
