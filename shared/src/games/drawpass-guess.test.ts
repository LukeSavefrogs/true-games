import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanOptions, redactOptions, savedOptions } from '../game';
import { LANGS } from '../i18n';
import { roomHasWinner } from '../registry';
import {
  drawpass,
  DRAWPASS_MAX_POINTS,
  DRAWPASS_MAX_STROKES,
  DRAWPASS_OPTIONS,
  SKETCH_CHOOSE_SECONDS,
  SKETCH_DRAW_MAX,
  SKETCH_GUESS_MAX,
  SKETCH_GUESS_MIN,
  SKETCH_GUESS_PAUSE_MS,
  SKETCH_RECAP_SECONDS,
  SKETCH_REVEAL_IDLE_MS,
  SKETCH_WORD_MAX,
  SKETCH_WORDS_MAX,
  sketchApply,
  sketchCompare,
  sketchCustomWords,
  sketchDiff,
  sketchPack,
  sketchRanking,
  sketchView,
  type DrawPassStroke,
  type SketchState,
  type SketchView,
} from './drawpass';
import { SKETCH_LEVELS, sketchWords } from './drawpass-words';

const NOW = 1_000_000;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const setup = (n = 3, options = {}) =>
  drawpass.setup(ids(n), { mode: 'guess', rounds: '2', seconds: '80', ...options }) as SketchState;

function play(s: SketchState, player: string, move: unknown) {
  const check = drawpass.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return drawpass.applyMove(s, check.move, player) as SketchState;
}
const refused = (s: SketchState, player: string, move: unknown) => !drawpass.checkMove(s, move, player).ok;
const expire = (s: SketchState, now: number) => drawpass.expire!(s, now) as SketchState;
const guess = (s: SketchState, i: number, text = s.word!) => play(s, `p${i}`, { turn: s.turn, guess: text });

/** The first turn, with `word` being drawn by p0. */
function drawing(word = 'castello', n = 3) {
  const s = setup(n);
  s.choices[0] = [{ word, level: 'easy' }];
  return play(s, 'p0', { turn: 0, pick: 0 });
}
const LINE: DrawPassStroke = { c: 1, w: 0, p: [0, 0, 10, 10] };

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('sketch & guess', () => {
  it('has a winner, unlike the classic mode', () => {
    expect(roomHasWinner('drawpass', { mode: 'guess' })).toBe(true);
    expect(roomHasWinner('drawpass', { mode: 'classic' })).toBe(false);
    expect(roomHasWinner('papersecrets', {})).toBe(false);
    expect(roomHasWinner('tictactoe', {})).toBe(true);
  });

  it('shows only the options of the chosen mode', () => {
    const shown = (mode: string, players: number) =>
      DRAWPASS_OPTIONS.filter((o) => o.shownIf?.({ mode, phrases: 'game' }, players) ?? true).map((o) => o.id);
    for (const n of [1, 2, 5]) expect(shown('guess', n)).toEqual(['mode', 'lang', 'rounds', 'seconds', 'words']);
    expect(shown('classic', 2)).toEqual(['mode', 'lang', 'turns']);
    expect(shown('classic', 5)).toEqual(['mode', 'phrases', 'lang']);
  });

  it('gives three different words for each turn, never the same twice', () => {
    for (const lang of LANGS) {
      const s = setup(10, { rounds: '5', lang });
      expect(s.choices).toHaveLength(50);
      for (const turn of s.choices) expect(turn.map((c) => c.level)).toEqual([...SKETCH_LEVELS]);
      expect(new Set(s.choices.flat().map((c) => c.word)).size).toBe(150);
    }
  });

  it("spreads the host's words over the turns", () => {
    const s = setup(3, { words: 'gnomo, zattera, sasso, gatto' });
    const own = s.choices.map((turn) => turn.filter((c) => c.level === null).length);
    expect(own).toEqual([1, 1, 1, 1, 0, 0]);
    expect(s.choices.every((turn) => turn.length === 3)).toBe(true);
    expect(s.choices.flat().filter((c) => c.word === 'gatto')).toHaveLength(1);
    const many = setup(2, { words: Array.from({ length: 60 }, (_, i) => `parola ${i}`).join(',') });
    expect(many.choices.flat().every((c) => c.level === null)).toBe(true);
    expect(many.choices.every((turn) => turn.length === 3)).toBe(true);
  });

  it('shows the words only to who is about to draw, and picks one when the time ends', () => {
    const s = setup();
    expect(sketchView(s, 'p0').choices).toHaveLength(3);
    for (const other of ['p1', 'p2', null]) expect(sketchView(s, other).choices).toBeNull();
    expect(refused(s, 'p1', { turn: 0, pick: 0 })).toBe(true);
    expect(refused(s, 'p0', { turn: 0, pick: 3 })).toBe(true);
    expect(refused(s, 'p1', { turn: 0, guess: 'casa' })).toBe(true);
    expect(drawpass.deadline!(s)).toBe(NOW + SKETCH_CHOOSE_SECONDS * 1000);
    const next = expire(s, NOW + SKETCH_CHOOSE_SECONDS * 1000);
    expect(next.phase).toBe('draw');
    expect(s.choices[0].map((c) => c.word)).toContain(next.word);
  });

  it('never tells the word to who can still guess it', () => {
    let s = drawing('castello');
    s = guess(s, 1, 'castella');
    vi.advanceTimersByTime(SKETCH_GUESS_PAUSE_MS);
    s = guess(s, 1, 'casa');
    const secret = (viewer: string | null) => JSON.stringify(sketchView(s, viewer));
    expect(secret('p0')).toContain('castello');
    for (const viewer of ['p1', 'p2', null]) expect(secret(viewer)).not.toContain('castello');
    // An answer that is almost right would help the others.
    expect(secret('p1')).toContain('castella');
    for (const viewer of ['p2', null]) expect(secret(viewer)).not.toContain('castella');
    expect(secret('p2')).toContain('casa');
    vi.advanceTimersByTime(SKETCH_GUESS_PAUSE_MS);
    s = guess(s, 1);
    expect(secret('p1')).toContain('castello');
    expect(secret('p2')).not.toContain('castello');
    expect(sketchView(s, 'p2').chat.at(-1)).toEqual({ id: 2, player: 1, kind: 'right' });
  });

  it('refuses answers from who draws and who has guessed', () => {
    let s = drawing();
    expect(refused(s, 'p0', { turn: 0, guess: 'castello' })).toBe(true);
    s = guess(s, 1);
    expect(refused(s, 'p1', { turn: 0, guess: 'ciao' })).toBe(true);
    expect(refused(s, 'p2', { turn: 0, guess: '  ' })).toBe(true);
    expect(refused(s, 'x', { turn: 0, guess: 'casa' })).toBe(true);
  });

  it('makes a player wait between two answers, but not the others', () => {
    const s = guess(drawing(), 1, 'casa');
    expect(refused(s, 'p1', { turn: 0, guess: 'castello' })).toBe(true);
    expect(refused(s, 'p2', { turn: 0, guess: 'castello' })).toBe(false);
    vi.advanceTimersByTime(SKETCH_GUESS_PAUSE_MS);
    expect(refused(s, 'p1', { turn: 0, guess: 'castello' })).toBe(false);
  });

  it('gives more points to who is faster, and to who draws for each right answer', () => {
    let s = drawing('castello', 4);
    s = guess(s, 1);
    vi.setSystemTime(NOW + 40_000);
    s = guess(s, 2);
    vi.setSystemTime(NOW + 80_000);
    s = expire(s, NOW + 80_000);
    expect(s.phase).toBe('recap');
    const half = (SKETCH_GUESS_MAX + SKETCH_GUESS_MIN) / 2;
    expect(s.gained).toEqual([Math.round((SKETCH_DRAW_MAX * 2) / 3), SKETCH_GUESS_MAX, half, null]);
    expect(s.scores).toEqual([67, 100, half, 0]);
    expect(sketchView(s, 'p3').word).toBe('castello');
  });

  it('ends the turn once everyone has guessed, then passes to the next player', () => {
    let s = guess(guess(drawing(), 1), 2);
    expect(s.phase).toBe('recap');
    s = expire(s, NOW + SKETCH_RECAP_SECONDS * 1000);
    expect(s).toMatchObject({ phase: 'choose', turn: 1, word: null, strokes: [], chat: [], shown: [] });
    expect(sketchView(s, 'p1').choices).toHaveLength(3);
  });

  it('gives letters as the time passes, never the whole word', () => {
    let s = drawing('castello');
    const hidden = () => sketchView(s, 'p1').mask!.filter((ch) => ch === null).length;
    expect(hidden()).toBe(8);
    expect(drawpass.deadline!(s)).toBe(NOW + 40_000);
    s = expire(s, NOW + 40_000);
    expect(hidden()).toBe(7);
    s = expire(s, NOW + 60_000);
    expect(hidden()).toBe(6);
    expect(drawpass.deadline!(s)).toBe(NOW + 80_000);
    s = drawing('sole');
    s = expire(s, NOW + 79_000);
    expect(hidden()).toBe(3);
    // Spaces and signs are in sight from the start.
    expect(sketchView(drawing('tiro alla fune'), 'p1').mask).toContain(' ');
  });

  it('ignores what arrives when its turn is over', () => {
    const s = guess(guess(drawing(), 1), 2);
    const next = expire(s, NOW + SKETCH_RECAP_SECONDS * 1000);
    for (const [state, player, move] of [
      [s, 'p0', { turn: 0, rev: s.rev, keep: 0, more: [], add: [LINE] }],
      [s, 'p1', { turn: 0, guess: 'casa' }],
      [next, 'p1', { turn: 0, guess: 'casa' }],
      [next, 'p0', { turn: 0, pick: 0 }],
    ] as const) {
      const after = play(state, player, move);
      expect(after).toBe(state);
      expect(drawpass.stream!(state, after, move as never)).toBeNull();
    }
    expect(refused(s, 'p0', { turn: 5, guess: 'casa' })).toBe(true);
  });

  it('keeps the drawings for the end, lighter and without the turns with nothing drawn', () => {
    let s = drawing();
    const line = { c: 1, w: 0, p: Array.from({ length: 12_000 }, (_, i) => (i * 7) % 600) };
    s = play(s, 'p0', { turn: 0, rev: s.rev, keep: 0, more: [], add: [line] });
    s = expire(s, s.deadline);
    expect(sketchView(s, 'p1').drawings).toBeNull();
    while (s.phase !== 'over') s = expire(s, s.deadline);
    const { drawings } = sketchView(s, 'p1');
    expect(drawings).toMatchObject([{ author: 0, text: 'castello', strokes: [{ c: 1, w: 0 }] }]);
    expect(drawings![0].strokes[0].p.length).toBeLessThanOrEqual(DRAWPASS_MAX_STROKES * 2 * 2);
    expect(sketchView(s, null).drawings).toEqual(drawings);
  });

  it('lets the host show the drawings to everyone before the ranking', () => {
    let s = drawpass.setup(ids(2), { mode: 'guess', rounds: '2' }, 'p1') as SketchState;
    for (let turn = 0; turn < 4; turn++) {
      const drawer = `p${turn % 2}`;
      s = play(s, drawer, { turn, pick: 0 });
      if (turn > 1) s = play(s, drawer, { turn, rev: s.rev, keep: 0, more: [], add: [LINE] });
      for (let i = 0; i < 2; i++) s = expire(s, s.deadline);
    }
    expect(s.phase).toBe('reveal');
    expect(drawpass.result(s)).toBeNull();
    const shown = () => sketchView(s, 'p0').shown;
    expect(shown()).toMatchObject({ at: 0, total: 2, picture: { author: 0 } });
    expect(sketchView(s, 'p0').drawings).toBeNull();
    // Only the host goes on, and an answer sent at the last moment is nobody's fault.
    expect(refused(s, 'p0', { nav: 'next', at: 0 })).toBe(true);
    expect(refused(s, 'p1', { nav: 'prev', at: 0 })).toBe(true);
    expect(refused(s, 'p1', { nav: 'end', at: 0 })).toBe(true);
    expect(play(s, 'p0', { turn: 3, guess: 'casa' })).toBe(s);
    s = play(s, 'p1', { nav: 'next', at: 0 });
    expect(shown()).toMatchObject({ at: 1, picture: { author: 1 } });
    // A double tap doesn't skip a drawing.
    expect(play(s, 'p1', { nav: 'next', at: 0 })).toBe(s);
    s = play(play(s, 'p1', { nav: 'prev', at: 1 }), 'p1', { nav: 'next', at: 0 });
    expect(drawpass.deadline!(s)).toBe(Date.now() + SKETCH_REVEAL_IDLE_MS);
    expect(expire(s, s.deadline).phase).toBe('over');
    // The host can also go straight to the ranking.
    expect(refused(s, 'p0', { nav: 'skip', at: 1 })).toBe(true);
    const skipped = play(play(s, 'p1', { nav: 'prev', at: 1 }), 'p1', { nav: 'skip', at: 0 });
    expect(skipped.phase).toBe('over');
    expect(sketchView(skipped, 'p0').drawings).toHaveLength(2);
    s = play(s, 'p1', { nav: 'next', at: 1 });
    expect(s.phase).toBe('over');
    expect(sketchView(s, 'p0').drawings).toHaveLength(2);
  });

  it('goes on with a game started before the drawings were kept', () => {
    const { drawings: _, ...old } = drawing();
    let s = old as SketchState;
    while (s.phase !== 'over') s = expire(s, s.deadline);
    expect(sketchView(s, 'p0').drawings).toEqual([]);
  });

  it('ends with the ranking after every round, or in a draw if all have the same points', () => {
    let s = setup(2);
    let turns = 0;
    while (s.phase !== 'over') {
      if (s.phase === 'recap') turns++;
      s = expire(s, s.deadline);
    }
    expect(turns).toBe(4);
    expect(drawpass.deadline!(s)).toBeNull();
    expect(drawpass.result(s)).toEqual({ winners: [] });
    expect(drawpass.result({ ...s, scores: [10, 30] })).toEqual({ winners: ['p1'] });
    expect(sketchRanking([10, 30, 10, 5]).map((r) => [r.player, r.place])).toEqual([
      [1, 1],
      [0, 2],
      [2, 2],
      [3, 4],
    ]);
  });
});

describe('the live drawing', () => {
  const stroke = (c: number, ...p: number[]): DrawPassStroke => ({ c, w: 1, p });

  it('reaches the others a change at a time', () => {
    let s = drawing();
    let view = sketchView(s, 'p1') as SketchView;
    const steps = [
      [stroke(1, 0, 0)],
      [stroke(1, 0, 0, 5, 5, 9, 9)],
      [stroke(1, 0, 0, 5, 5, 9, 9), stroke(2, 1, 1)],
      [stroke(1, 0, 0, 5, 5, 9, 9)],
      [],
      [stroke(3, 7, 7), stroke(3, 8, 8)],
    ];
    for (const to of steps) {
      const move = { turn: 0, rev: s.rev, ...sketchDiff(s.strokes, to)! };
      const next = play(s, 'p0', move);
      view = drawpass.follow!(view, drawpass.stream!(s, next, move)) as SketchView;
      s = next;
      expect(s.strokes).toEqual(to);
      expect(view.strokes).toEqual(to);
      expect(view.rev).toBe(s.rev);
    }
    // Sent twice, or already in the view: nothing changes.
    const again = { turn: 0, rev: s.rev - 1, keep: 0, more: [], add: [LINE] };
    expect(play(s, 'p0', again)).toBe(s);
    expect(drawpass.follow!(view, { rev: s.rev, keep: 0, more: [], add: [] })).toBe(view);
  });

  it('sends only the new points of a longer stroke', () => {
    expect(sketchDiff([stroke(1, 0, 0)], [stroke(1, 0, 0, 5, 5)])).toEqual({ keep: 1, more: [5, 5], add: [] });
    expect(sketchDiff([stroke(1, 0, 0)], [stroke(1, 0, 0)])).toBeNull();
    expect(sketchDiff([stroke(1, 0, 0)], [stroke(2, 0, 0)])).toEqual({ keep: 0, more: [], add: [stroke(2, 0, 0)] });
    expect(sketchApply([stroke(1, 0, 0)], { keep: 1, more: [5, 5], add: [] })).toEqual([stroke(1, 0, 0, 5, 5)]);
  });

  it('refuses changes by others, malformed or too big', () => {
    const s = drawing();
    const change = { turn: 0, rev: s.rev, keep: 0, more: [], add: [LINE] };
    expect(refused(s, 'p0', change)).toBe(false);
    expect(refused(s, 'p1', change)).toBe(true);
    const long = { c: 1, w: 0, p: Array(DRAWPASS_MAX_POINTS * 2).fill(1) };
    for (const bad of [
      { keep: 1 },
      { keep: -1 },
      { more: [1, 1] },
      { more: 'x' },
      { add: null },
      { add: [{ c: 99, w: 0, p: [1, 1] }] },
      { add: [{ c: 1, w: 0, p: [1] }] },
      { add: [{ c: 1, w: 0, p: [-1, 700] }] },
      { add: [long, LINE] },
    ])
      expect(refused(s, 'p0', { ...change, ...bad })).toBe(true);
  });

  it('packs a stroke so that it only grows while the finger is down', () => {
    const points = Array.from({ length: 200 }, (_, i) => ({ x: i * 1.7, y: Math.sin(i / 9) * 50 + 100 }));
    let before: number[] = [];
    for (let n = 1; n <= points.length; n += 7) {
      const [{ p }] = sketchPack([{ c: 1, w: 1, points: points.slice(0, n) }], true);
      expect(p.slice(0, before.length)).toEqual(before);
      before = p;
    }
    const [{ p }] = sketchPack([{ c: 1, w: 1, points }], false);
    expect(p.at(-2)).toBe(Math.round(points.at(-1)!.x));
    const huge = Array.from({ length: 10 }, () => ({
      c: 1,
      w: 1,
      points: Array.from({ length: 1000 }, (_, i) => ({ x: (i % 2) * 600, y: 0 })),
    }));
    const size = sketchPack(huge, false).reduce((n, s) => n + s.p.length / 2, 0);
    expect(size).toBe(DRAWPASS_MAX_POINTS);
  });
});

describe('sketchCompare', () => {
  it.each([
    ['Castello', 'castello', 'right'],
    ['  un castello! ', 'castello', 'right'],
    ["l'albero", 'albero', 'right'],
    ['L’ALBERO', 'albero', 'right'],
    ['arbol', 'árbol', 'right'],
    ['icecream', 'ice cream', 'right'],
    ['castelo', 'castello', 'close'],
    ['cassetta', 'castello', 'wrong'],
    ['mele', 'mela', 'close'],
    ['un castello di sabbia', 'castello', 'close'],
    ['soletta', 'sole', 'wrong'],
    ['casa', 'castello', 'wrong'],
    ['?', 'sole', 'wrong'],
    ['re', 'te', 'wrong'],
    ['è un DJ', 'DJ', 'close'],
  ])('%s for %s is %s', (text, word, expected) => {
    expect(sketchCompare(text, word)).toBe(expected);
  });
});

describe('the words', () => {
  it('are as many in every language, all different and enough for the longest game', () => {
    for (const level of SKETCH_LEVELS)
      expect(new Set(LANGS.map((lang) => sketchWords(lang, level).length)).size).toBe(1);
    for (const lang of LANGS) {
      const all = SKETCH_LEVELS.flatMap((level) => sketchWords(lang, level));
      expect(sketchCustomWords(all.slice(0, 90).join(',')).length).toBe(90);
      expect(new Set(all).size).toBe(all.length);
      for (const level of SKETCH_LEVELS) expect(sketchWords(lang, level).length).toBeGreaterThanOrEqual(50);
      for (const word of all) {
        expect(word).toBe(word.trim());
        expect(word.length).toBeGreaterThanOrEqual(3);
        expect(word.length).toBeLessThanOrEqual(SKETCH_WORD_MAX);
      }
    }
  });

  it('of the host are cleaned, hidden to the others and not saved', () => {
    expect(sketchCustomWords(' gnomo ,, Gnomo\nzattera;  re  magio , x')).toEqual(['gnomo', 'zattera', 're magio']);
    expect(sketchCustomWords(Array.from({ length: 200 }, (_, i) => `n${i}`).join())).toHaveLength(SKETCH_WORDS_MAX);
    const options = cleanOptions(DRAWPASS_OPTIONS, { mode: 'guess', words: 'gnomo,zattera' });
    expect(options.words).toBe('gnomo, zattera');
    expect(redactOptions(DRAWPASS_OPTIONS, options).words).toBe('2');
    expect(savedOptions(DRAWPASS_OPTIONS, options)).not.toHaveProperty('words');
    expect(cleanOptions(DRAWPASS_OPTIONS, { words: 12 }).words).toBe('');
  });
});
