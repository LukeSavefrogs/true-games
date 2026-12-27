import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DRAWPASS_GRACE_MS,
  DRAWPASS_MAX_POINTS,
  DRAWPASS_OPTIONS,
  DRAWPASS_REVEAL_IDLE_MS,
  DRAWPASS_SIZE,
  DRAWPASS_TEXT_MAX,
  drawpass as game,
  drawpassClassic as drawpass,
  drawPassAlbum,
  drawPassCleanText,
  drawPassKind,
  drawPassPack,
  drawPassPictures,
  drawPassSeconds,
  drawPassView,
  type DrawPassEntry,
  type DrawPassState,
} from './drawpass';
import { DRAWPASS_PHRASES } from './drawpass-phrases';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const LINE = [{ c: 1, w: 0, p: [0, 0, 10, 10] }];

function play(s: DrawPassState, player: string, move: unknown) {
  const check = drawpass.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return drawpass.applyMove(s, check.move, player);
}
const send = (s: DrawPassState, i: number) =>
  play(
    s,
    `p${i}`,
    drawPassView(s, null).kind === 'text'
      ? { turn: s.turn, text: `t${s.turn} by ${i}` }
      : { turn: s.turn, strokes: [{ c: 1, w: 0, p: [s.turn, i] }] },
  );
/** Macaron: the drawing to copy has been seen, and disappears. */
const look = (s: DrawPassState) => (s.looking ? drawpass.expire(s, drawpass.deadline(s)!) : s);
function playTurns(s: DrawPassState) {
  while (s.phase === 'play') {
    s = look(s);
    for (let i = 0, turn = s.turn; i < s.players.length && s.turn === turn; i++) s = send(s, i);
  }
  return s;
}
function playTurn(s: DrawPassState) {
  s = look(s);
  for (let i = 0; i < s.players.length; i++) s = send(s, i);
  return s;
}
/** A game between two, which starts from a drawing, up to its first guess. */
const duel = (options = {}) => drawpass.setup(ids(2), options);
const refused = (s: DrawPassState, player: string, move: unknown) => !drawpass.checkMove(s, move, player).ok;

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('drawpass', () => {
  it('lasts 4 or 6 turns with 2 players, one per player with more', () => {
    const turns = (n: number, options = {}) => drawPassView(drawpass.setup(ids(n), options), 'p0').count.total;
    expect(turns(2, { turns: '4' })).toBe(4);
    expect(turns(2, { turns: '6' })).toBe(6);
    for (let n = 3; n <= 10; n++) {
      expect(turns(n, { turns: '6' })).toBe(n);
      expect(turns(n, { phrases: 'game' })).toBe(n);
    }
  });

  it('offers the options that the number of players leaves open', () => {
    const shown = (players: number | undefined, values = {}) =>
      DRAWPASS_OPTIONS.filter((o) => o.shownIf?.(values, players)).map((o) => o.id);
    expect(shown(undefined)).toEqual([]);
    expect(shown(1)).toEqual([]);
    expect(shown(2)).toEqual(['lang', 'turns']);
    expect(shown(3)).toEqual(['phrases']);
    expect(shown(3, { phrases: 'game' })).toEqual(['phrases', 'lang']);
  });

  it.each(['4', '6'])('never has two players guess a sentence they know (%s turns)', (turns) => {
    let s = duel({ turns });
    const given = new Set<string>();
    while (s.phase === 'play') {
      for (const me of [0, 1]) {
        const { kind, task } = drawPassView(s, `p${me}`);
        if (kind === 'drawing') {
          // Always a new sentence, which the other player doesn't get.
          const { author, text } = task as { author: null; text: string };
          expect(author).toBeNull();
          expect(given).not.toContain(text);
          given.add(text);
          expect(JSON.stringify(drawPassView(s, `p${1 - me}`))).not.toContain(JSON.stringify(text));
        } else expect(task).toMatchObject({ kind: 'drawing', author: 1 - me });
      }
      s = send(send(s, 0), 1);
    }
    expect(given.size).toBe(Number(turns));
  });

  it.each([3, 4, 10])('can give out the sentences with %i players', (n) => {
    const start = drawpass.setup(ids(n), { phrases: 'game', lang: 'en' });
    expect(drawPassView(start, 'p0')).toMatchObject({ kind: 'drawing', count: { now: 1 }, timeLeft: 120_000 });
    const first = start.albums.map((a) => (a[0] as { text: string }).text);
    expect(new Set(first).size).toBe(n);
    for (const text of first) expect(DRAWPASS_PHRASES.en).toContain(text);
    const s = playTurns(start);
    // Everyone plays once on each album.
    for (const [given, ...steps] of s.albums) {
      expect(given!.author).toBeNull();
      expect(new Set(steps.map((e) => e!.author)).size).toBe(n);
    }
  });

  it.each([3, 4, 10])('passes the albums round with %i players', (n) => {
    const s = playTurns(drawpass.setup(ids(n)));
    expect(s.phase).toBe('reveal');
    s.albums.forEach((steps, album) =>
      steps.forEach((entry, t) => {
        expect(entry!.kind).toBe(drawPassKind(t, n));
        expect(drawPassAlbum(entry!.author!, t, n)).toBe(album);
      }),
    );
    // Nobody works twice on the same album.
    for (const steps of s.albums) expect(new Set(steps.map((e) => e!.author)).size).toBe(n);
  });

  it('moves on as soon as everyone has sent, with the time of the next turn', () => {
    let s = drawpass.setup(ids(3));
    expect(drawPassView(s, 'p0').timeLeft).toBe(45_000);
    vi.advanceTimersByTime(5_000);
    s = send(send(s, 2), 0);
    expect(s.turn).toBe(0);
    expect(drawPassView(s, 'p1').ready).toEqual([true, false, true]);
    s = send(s, 1);
    expect(s.turn).toBe(1);
    expect(drawPassView(s, 'p1').timeLeft).toBe(120_000);
    expect([0, 1, 2, 3].map((t) => drawPassSeconds(t, 3))).toEqual([45, 120, 30, 120]);
  });

  it('shows each player only the step before theirs', () => {
    let s = drawpass.setup(ids(3));
    s = send(s, 1);
    expect(JSON.stringify(drawPassView(s, 'p0'))).not.toContain('t0 by 1');
    s = send(send(s, 0), 2);
    expect(drawPassView(s, 'p0').task).toEqual({ kind: 'text', author: 1, text: 't0 by 1' });
    const spectator = drawPassView(s, null);
    expect(spectator).toMatchObject({ me: -1, task: null, shown: null, albums: null });
  });

  it('refuses late, repeated, empty and malformed steps', () => {
    let s = drawpass.setup(ids(3));
    expect(refused(s, 'p0', { turn: 0, text: ' \n ' })).toBe(true);
    expect(refused(s, 'p0', { turn: 0, strokes: LINE })).toBe(true);
    expect(refused(s, 'x', { turn: 0, text: 'ciao' })).toBe(true);
    expect(refused(s, 'p0', null)).toBe(true);
    s = send(s, 0);
    expect(refused(s, 'p0', { turn: 0, text: 'di nuovo' })).toBe(true);
    s = send(send(s, 1), 2);
    expect(refused(s, 'p0', { turn: 0, text: 'tardi' })).toBe(true);
    const bad = [
      [],
      [null],
      [{ c: 99, w: 0, p: [0, 0] }],
      [{ c: -1, w: 0, p: [0, 0] }],
      [{ c: 1, w: 3, p: [0, 0] }],
      [{ c: 1, w: 0, p: [0] }],
      [{ c: 1, w: 0, p: [0, DRAWPASS_SIZE + 1] }],
      [{ c: 1, w: 0, p: [0, 1.5] }],
      [{ c: 1, w: 0, p: ['0', 0] }],
      [{ c: 1, w: 0, p: Array(DRAWPASS_MAX_POINTS * 2 + 2).fill(0) }],
    ];
    for (const strokes of bad) expect(refused(s, 'p0', { turn: 1, strokes })).toBe(true);
    expect(refused(s, 'p0', { turn: 1, strokes: LINE })).toBe(false);
  });

  it('cleans and shortens the sentences', () => {
    const s = drawpass.setup(ids(3));
    const check = drawpass.checkMove(s, { turn: 0, text: `  un\n\tgatto ${'x'.repeat(300)}` }, 'p0');
    const text = check.ok && 'text' in check.move ? check.move.text : '';
    expect(text).toMatch(/^un gatto x/);
    expect(text).toHaveLength(DRAWPASS_TEXT_MAX);
  });

  it('goes on without who ran out of time, after a short grace', () => {
    let s = send(drawpass.setup(ids(3)), 0);
    const end = s.deadline;
    expect(drawpass.deadline!(s)).toBe(end + DRAWPASS_GRACE_MS);
    expect(drawpass.expire!(s, end)).toBe(s);
    s = drawpass.expire!(s, end + DRAWPASS_GRACE_MS);
    expect(s.turn).toBe(1);
    expect(s.albums.map((a) => (a[0] as { text: string | null }).text)).toEqual(['t0 by 0', null, null]);
  });

  it('lets only the host skip the reveal', () => {
    const s = play(playTurns(drawpass.setup(ids(3), {}, 'p1')), 'p1', { nav: 'next' });
    expect(refused(s, 'p0', { nav: 'skip' })).toBe(true);
    const end = play(s, 'p1', { nav: 'skip' });
    expect(drawpass.result(end)).toEqual({ winners: [] });
    expect(drawPassView(end, 'p0').albums).toHaveLength(3);
  });

  it('lets only the host lead the reveal, step by step and back, then ends with no winner', () => {
    let s = playTurns(drawpass.setup(ids(3), {}, 'p1'));
    expect(s.host).toBe(1);
    expect(refused(s, 'p0', { nav: 'next' })).toBe(true);
    expect(refused(s, 'p1', { nav: 'prev' })).toBe(true);
    for (let i = 0; i < 3; i++) s = play(s, 'p1', { nav: 'next' });
    expect(drawPassView(s, 'p0').shown).toMatchObject({ album: 1, step: 0, entry: { text: 't0 by 1' } });
    s = play(s, 'p1', { nav: 'prev' });
    expect(s.shown).toEqual({ album: 0, step: 2 });
    for (let i = 2; i < 9; i++) {
      expect(drawpass.result(s)).toBeNull();
      s = play(s, 'p1', { nav: 'next' });
    }
    expect(drawpass.result(s)).toEqual({ winners: [] });
    expect(drawPassView(s, null).albums).toHaveLength(3);
    expect(drawpass.deadline!(s)).toBeNull();
  });

  it('gathers the drawings, each with the sentence it was made from', () => {
    let s = drawpass.setup(ids(3));
    // p0 writes nothing, then p1 draws nothing.
    s = send(send(s, 1), 2);
    s = drawpass.expire(s, drawpass.deadline(s)!);
    s = send(send(s, 0), 2);
    s = drawpass.expire(s, drawpass.deadline(s)!);
    s = playTurns(s);
    const pictures = drawPassPictures(s.albums as DrawPassEntry[][]);
    expect(pictures.map(({ author, text }) => [author, text])).toEqual([
      [2, null],
      [0, 't0 by 1'],
    ]);
  });

  it('ends a reveal left alone', () => {
    const s = playTurns(drawpass.setup(ids(2)));
    const at = drawpass.deadline!(s)!;
    expect(at).toBe(Date.now() + DRAWPASS_REVEAL_IDLE_MS);
    expect(drawpass.expire!(s, at).phase).toBe('over');
  });
});

describe('macaron', () => {
  const start = (n: number, options = {}) => drawpass.setup(ids(n), { mode: 'macaron', lang: 'en', ...options });
  const word = (s: DrawPassState, album: number) => (s.albums[album][0] as { text: string }).text;

  it('needs 3 players, and shows only the language', () => {
    expect(game.checkPlayers!(2, { mode: 'macaron' })).toMatch(/at least 3/);
    expect(game.checkPlayers!(3, { mode: 'macaron' })).toBeNull();
    for (const mode of ['classic', 'guess']) expect(game.checkPlayers!(2, { mode })).toBeNull();
    expect(game.hasWinner!({ mode: 'macaron' })).toBe(false);
    const shown = DRAWPASS_OPTIONS.filter((o) => o.shownIf?.({ mode: 'macaron', phrases: 'game' }, 3));
    expect(shown.map((o) => o.id)).toEqual(['lang']);
  });

  it.each([3, 4, 10])('has only drawings between the word and the guess with %i players', (n) => {
    const s = playTurns(start(n));
    expect(new Set(s.albums.map((_, a) => word(s, a))).size).toBe(n);
    for (const [given, ...steps] of s.albums) {
      expect(given).toMatchObject({ kind: 'text', author: null });
      expect(steps.map((e) => e!.kind)).toEqual([...Array(n - 1).fill('drawing'), 'text']);
      // Everyone plays once on each chain: who guesses has never seen it.
      expect(new Set(steps.map((e) => e!.author)).size).toBe(n);
    }
  });

  it('gives the word only to who draws first, and text only in the last turn', () => {
    let s = start(3);
    expect(drawPassView(s, 'p0')).toMatchObject({ mode: 'macaron', kind: 'drawing', count: { now: 1, total: 3 } });
    expect(drawPassView(s, 'p0').task).toMatchObject({ kind: 'text', author: null });
    s = send(send(send(s, 0), 1), 2);
    // First only to look at, then only from memory.
    expect(drawPassView(s, 'p0')).toMatchObject({
      kind: 'drawing',
      looking: true,
      task: { kind: 'drawing', author: 1 },
    });
    expect(drawPassView(s, 'p0').timeLeft).toBe(10_000);
    expect(refused(s, 'p0', { turn: 2, strokes: LINE })).toBe(true);
    s = look(s);
    expect(drawPassView(s, 'p0', 1_010_000)).toMatchObject({
      kind: 'drawing',
      looking: false,
      task: null,
      timeLeft: 120_000,
    });
    expect(refused(s, 'p0', { turn: 2, text: 'cat' })).toBe(true);
    s = send(send(send(s, 0), 1), 2);
    expect(drawPassView(s, 'p0').looking).toBe(false);
    expect(drawPassView(s, 'p0')).toMatchObject({ kind: 'text', timeLeft: 30_000, task: { author: 1 } });
    expect(refused(s, 'p0', { turn: 3, strokes: LINE })).toBe(true);
    for (const p of [...ids(3), null])
      for (let a = 0; a < 3; a++) expect(JSON.stringify(drawPassView(s, p))).not.toContain(`"${word(s, a)}"`);
  });

  it('goes back to the last thing drawn when someone draws nothing', () => {
    const timeout = (s: DrawPassState) => drawpass.expire(s, drawpass.deadline(s)!);
    // The first ones draw nothing: the next ones draw the word.
    let s = timeout(start(4));
    const album = drawPassAlbum(0, s.turn, 4);
    expect(drawPassView(s, 'p0').task).toMatchObject({ kind: 'text', text: word(s, album) });
    // Nobody has a drawing to look at.
    expect(s.looking).toBe(false);
    s = timeout(look(playTurn(s)));
    expect(drawPassView(s, 'p0').task).toMatchObject({ kind: 'drawing', strokes: [{ p: [2, 2] }] });
    // Only one draws: the others keep the word while that player copies from memory.
    s = timeout(send(start(4), 1));
    expect(drawPassView(s, 'p0')).toMatchObject({ looking: true, task: { kind: 'drawing', author: 1 } });
    s = look(s);
    expect(drawPassView(s, 'p0').task).toBeNull();
    expect(drawPassView(s, 'p1').task).toMatchObject({ kind: 'text', text: word(s, drawPassAlbum(1, s.turn, 4)) });
    // Nothing at all: still not the word.
    s = timeout(timeout(timeout(start(4))));
    expect(drawPassView(s, 'p0')).toMatchObject({ kind: 'text', task: null });
  });

  it('gathers every drawing with the word of its chain', () => {
    const s = playTurns(start(3));
    const pictures = drawPassPictures(s.albums as DrawPassEntry[][], true);
    expect(pictures.map((p) => p.text)).toEqual([0, 0, 1, 1, 2, 2].map((a) => word(s, a)));
    expect(pictures.map((p) => p.copy)).toEqual([0, 1, 0, 1, 0, 1]);
  });

  it('counts the copies from the first drawing there is', () => {
    // The first ones draw nothing: the next ones draw the word, and theirs is the original.
    const start4 = start(4);
    const s = playTurns(drawpass.expire(start4, drawpass.deadline(start4)!));
    const pictures = drawPassPictures(s.albums as DrawPassEntry[][], true);
    expect(pictures.map((p) => p.copy)).toEqual([0, 1, 0, 1, 0, 1, 0, 1]);
  });

  it('gives 5 points a turn, with no limit, unlike the classic mode', () => {
    expect(game.points!(start(4))).toBe(20);
    expect(game.points!(start(10))).toBe(50);
    expect(game.points!(drawpass.setup(ids(4)))).toBeNull();
    expect(game.points!(game.setup(ids(4), { mode: 'guess' }))).toBeNull();
  });
});

describe('the sentences of the game', () => {
  it('are as many in every language, all different and short enough', () => {
    for (const list of Object.values(DRAWPASS_PHRASES)) {
      expect(list).toHaveLength(DRAWPASS_PHRASES.it.length);
      expect(new Set(list).size).toBe(list.length);
      for (const text of list) expect(drawPassCleanText(text)).toBe(text);
    }
  });
});

describe('drawPassPack', () => {
  it('rounds and clamps the points, keeps both ends and the dots', () => {
    const points = [
      { x: -5, y: 0.4 },
      { x: 1, y: 1 },
      { x: 50.6, y: 1 },
      { x: 51, y: 1 },
    ];
    expect(
      drawPassPack([
        { c: 1, w: 2, points },
        { c: 2, w: 0, points: [{ x: 9, y: 9 }] },
        { c: 2, w: 0, points: [] },
      ]),
    ).toEqual([
      { c: 1, w: 2, p: [0, 0, 51, 1, 51, 1] },
      { c: 2, w: 0, p: [9, 9] },
    ]);
  });

  it('thins a huge drawing until the rules accept it', () => {
    const points = Array.from({ length: 60_000 }, (_, i) => ({ x: (i * 7) % 600, y: (i * 3) % 600 }));
    const strokes = drawPassPack([{ c: 1, w: 0, points }]);
    const s = duel();
    expect(refused(s, 'p0', { turn: 1, strokes })).toBe(false);
  });
});
