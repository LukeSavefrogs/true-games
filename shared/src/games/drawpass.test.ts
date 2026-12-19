import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DRAWPASS_GRACE_MS,
  DRAWPASS_MAX_POINTS,
  DRAWPASS_REVEAL_IDLE_MS,
  DRAWPASS_SIZE,
  DRAWPASS_TEXT_MAX,
  drawpass,
  drawPassAlbum,
  drawPassKind,
  drawPassPack,
  drawPassSeconds,
  drawPassView,
  type DrawPassState,
} from './drawpass';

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
    drawPassKind(s.turn) === 'text'
      ? { turn: s.turn, text: `t${s.turn} by ${i}` }
      : { turn: s.turn, strokes: [{ c: 1, w: 0, p: [s.turn, i] }] },
  );
function playTurns(s: DrawPassState) {
  while (s.phase === 'play')
    for (let i = 0, turn = s.turn; i < s.players.length && s.turn === turn; i++) s = send(s, i);
  return s;
}
const refused = (s: DrawPassState, player: string, move: unknown) => !drawpass.checkMove(s, move, player).ok;

beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('drawpass', () => {
  it('lasts 4 or 6 turns with 2 players, one per player with more', () => {
    expect(drawpass.setup(ids(2), { turns: '4' }).turns).toBe(4);
    expect(drawpass.setup(ids(2), { turns: '6' }).turns).toBe(6);
    for (let n = 3; n <= 10; n++) expect(drawpass.setup(ids(n), { turns: '6' }).turns).toBe(n);
  });

  it('offers the number of turns only with 2 players', () => {
    const { shownIf } = drawpass.options![0];
    expect([1, 2, 3].map((n) => shownIf!({}, n))).toEqual([false, true, false]);
  });

  it.each([2, 3, 4, 10])('passes the albums round with %i players', (n) => {
    const s = playTurns(drawpass.setup(ids(n)));
    expect(s.phase).toBe('reveal');
    s.albums.forEach((steps, album) =>
      steps.forEach((entry, t) => {
        expect(entry!.kind).toBe(drawPassKind(t));
        expect(drawPassAlbum(entry!.author, t, n)).toBe(album);
      }),
    );
    // With 3 players or more nobody works twice on the same album.
    if (n > 2) for (const steps of s.albums) expect(new Set(steps.map((e) => e!.author)).size).toBe(n);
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
    expect([0, 1, 2, 3].map(drawPassSeconds)).toEqual([45, 120, 30, 120]);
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
    let s = drawpass.setup(ids(2));
    expect(refused(s, 'p0', { turn: 0, text: ' \n ' })).toBe(true);
    expect(refused(s, 'p0', { turn: 0, strokes: LINE })).toBe(true);
    expect(refused(s, 'x', { turn: 0, text: 'ciao' })).toBe(true);
    expect(refused(s, 'p0', null)).toBe(true);
    s = send(s, 0);
    expect(refused(s, 'p0', { turn: 0, text: 'di nuovo' })).toBe(true);
    s = send(s, 1);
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
    const s = drawpass.setup(ids(2));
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

  it('ends a reveal left alone', () => {
    const s = playTurns(drawpass.setup(ids(2)));
    const at = drawpass.deadline!(s)!;
    expect(at).toBe(Date.now() + DRAWPASS_REVEAL_IDLE_MS);
    expect(drawpass.expire!(s, at).phase).toBe('over');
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
    let s = drawpass.setup(ids(2));
    s = send(send(s, 0), 1);
    expect(refused(s, 'p0', { turn: 1, strokes })).toBe(false);
  });
});
