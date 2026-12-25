import { describe, expect, it } from 'vitest';
import {
  BLOCKS_COLS,
  BLOCKS_HIDDEN,
  BLOCKS_KINDS,
  BLOCKS_ROWS,
  blocksFall,
  blocksFits,
  blocksHardDrop,
  blocksHold,
  blocksLanding,
  blocksLock,
  blocksPieceCells,
  blocksRotate,
  blocksSetup,
  blocksShape,
  blocksShift,
  blocksStepMs,
  type BlocksKind,
  type BlocksState,
} from './blocks';

const TOTAL = BLOCKS_ROWS + BLOCKS_HIDDEN;

/** A game with the bottom rows given as text ('#' full, '.' empty), and `kind` falling at the top. */
function withRows(kind: BlocksKind, ...rows: string[]): BlocksState {
  const s = blocksSetup('easy', 1);
  const board = s.board.map((r) => r.slice());
  rows.forEach((row, i) => {
    board[TOTAL - rows.length + i] = row.split('').map((c) => (c === '#' ? 1 : 0));
  });
  return { ...s, board, piece: { kind, rot: 0, x: 3, y: BLOCKS_HIDDEN - 1 } };
}

describe('Blocks', () => {
  it('gives every piece once in each set of seven', () => {
    let s = blocksSetup('easy', 42);
    const seen: BlocksKind[] = [];
    for (let i = 0; i < 21; i++) {
      seen.push(s.piece.kind);
      s = blocksHardDrop({ ...s, board: blocksSetup('easy', 1).board }).state;
    }
    for (let i = 0; i < 21; i += 7) expect([...seen.slice(i, i + 7)].sort()).toEqual([...BLOCKS_KINDS].sort());
  });

  it('plays the same game from the same seed', () => {
    expect(blocksSetup('easy', 7)).toEqual(blocksSetup('easy', 7));
    expect(blocksSetup('hard', 7).level).toBe(10);
  });

  it('has four squares in every turn, back where it started after four', () => {
    for (const k of BLOCKS_KINDS) {
      for (let r = 0; r < 4; r++) expect(new Set(blocksShape(k, r).map(String)).size).toBe(4);
      expect(blocksShape(k, 4)).toEqual(blocksShape(k, 0));
    }
  });

  it('shows a new piece on the first row of the screen', () => {
    for (const k of BLOCKS_KINDS) {
      const cells = blocksPieceCells({ kind: k, rot: 0, x: 3, y: BLOCKS_HIDDEN - 1 });
      expect(Math.max(...cells.map(([, y]) => y))).toBe(0);
    }
  });

  it('stops at the walls', () => {
    let s: BlocksState | null = withRows('O');
    let steps = 0;
    while (s && blocksShift(s, -1)) {
      s = blocksShift(s, -1);
      steps++;
    }
    expect(steps).toBe(4);
    expect(Math.min(...blocksPieceCells(s!.piece).map(([x]) => x))).toBe(0);
  });

  it('kicks a turning piece away from the wall', () => {
    // An upright I against the right wall can still lie down.
    let s = withRows('I');
    s = blocksRotate(s, 1)!;
    while (blocksShift(s, 1)) s = blocksShift(s, 1)!;
    expect(Math.max(...blocksPieceCells(s.piece).map(([x]) => x))).toBe(BLOCKS_COLS - 1);
    const turned = blocksRotate(s, 1);
    expect(turned).not.toBeNull();
    expect(blocksFits(turned!.board, turned!.piece)).toBe(true);
  });

  it('falls until it rests, scoring soft drops', () => {
    let s: BlocksState = withRows('T');
    let rows = 0;
    for (let next = blocksFall(s, 1); next; next = blocksFall(s, 1)) {
      s = next;
      rows++;
    }
    // From the first row on screen down to the last one.
    expect(rows).toBe(BLOCKS_ROWS - 1);
    expect(s.score).toBe(rows);
    expect(blocksLanding(s)).toBe(s.piece.y);
  });

  it('clears full lines and pays them by the level', () => {
    const s = withRows('I', '######....', '######....', '######.###', '######.###');
    // An upright I in the gap of column 6.
    let p = blocksRotate(s, 1)!;
    while (Math.min(...blocksPieceCells(p.piece).map(([x]) => x)) < 6) p = blocksShift(p, 1)!;
    const r = blocksHardDrop(p);
    expect(r.cleared).toHaveLength(2);
    expect(r.state.lines).toBe(2);
    expect(r.state.score).toBe(r.rows * 2 + 300);
    expect(r.state.bestClear).toBe(2);
    // The top of the I falls with the rows above it.
    expect(r.state.board[TOTAL - 1].join('')).toBe('1111111000');
  });

  it('pays four lines at once the most', () => {
    const full = '#########.';
    const s = withRows('I', full, full, full, full);
    let p = blocksRotate(s, 1)!;
    while (blocksShift(p, 1)) p = blocksShift(p, 1)!;
    const r = blocksHardDrop({ ...p, level: 3 });
    expect(r.cleared).toHaveLength(4);
    expect(r.state.score - r.rows * 2).toBe(800 * 3);
    expect(r.state.board.every((row) => row.every((c) => c === 0))).toBe(true);
  });

  it('goes up a level every ten lines', () => {
    const full = '#########.';
    const s = { ...withRows('I', full, full, full, full), lines: 8 };
    let p = blocksRotate(s, 1)!;
    while (blocksShift(p, 1)) p = blocksShift(p, 1)!;
    expect(blocksHardDrop(p).state.level).toBe(2);
  });

  it('ends when a new piece has no room', () => {
    const s = blocksSetup('easy', 3);
    // A tower in the middle reaches the top: the next piece can't appear.
    const board = s.board.map((r, y) => (y >= BLOCKS_HIDDEN ? r.map((_, x) => (x >= 3 && x <= 6 ? 1 : 0)) : r));
    const r = blocksLock({ ...s, board, piece: { kind: 'T', rot: 0, x: 0, y: BLOCKS_HIDDEN - 1 } });
    expect(r.cleared).toEqual([]);
    expect(r.state.over).toBe(true);
    expect(blocksFall(r.state)).toBeNull();
  });

  it('ends a game that fills the well, never looping', () => {
    let s = blocksSetup('easy', 9);
    for (let i = 0; i < 200 && !s.over; i++) s = blocksHardDrop(s).state;
    expect(s.over).toBe(true);
    expect(s.pieces).toBeLessThan(200);
  });

  it('keeps a piece aside, then swaps it, once per piece', () => {
    const s = blocksSetup('easy', 5);
    const [second, third] = s.queue;
    const held = blocksHold(blocksFall(s)!)!;
    expect(held.hold).toBe(s.piece.kind);
    expect(held.piece).toEqual({ kind: second, rot: 0, x: 3, y: BLOCKS_HIDDEN - 1 });
    expect(held.queue[0]).toBe(third);
    expect(blocksHold(held)).toBeNull();
    const after = blocksHardDrop(held).state;
    expect(after.piece.kind).toBe(third);
    const back = blocksHold(after)!;
    expect(back.piece.kind).toBe(s.piece.kind);
    expect(back.hold).toBe(third);
    // A swap takes nothing from the queue.
    expect(back.queue).toEqual(after.queue);
  });

  it('never loses or repeats a piece by holding', () => {
    let s = blocksSetup('easy', 11);
    const seen: string[] = [];
    for (let i = 0; i < 14; i++) {
      s = blocksHold(s) ?? s;
      seen.push(s.piece.kind);
      s = { ...blocksHardDrop(s).state, board: blocksSetup('easy', 1).board, over: false };
    }
    // 14 pieces played, one kept and one falling: two whole bags and two of the third.
    const all = [...seen, s.hold!, s.piece.kind];
    for (const k of BLOCKS_KINDS) expect(all.filter((x) => x === k).length).toBeGreaterThanOrEqual(2);
  });

  it('does not hold when the other piece has no room', () => {
    const s = blocksSetup('easy', 5);
    const board = s.board.map((r, y) => (y === BLOCKS_HIDDEN ? r.map((_, x) => (x < 9 ? 1 : 0)) : r));
    expect(blocksHold({ ...s, board, piece: { ...s.piece, y: 0 } })).toBeNull();
  });

  it('falls faster at higher levels, down to a floor', () => {
    expect(blocksStepMs(1)).toBe(800);
    expect(blocksStepMs(5)).toBeLessThan(blocksStepMs(1));
    expect(blocksStepMs(30)).toBe(50);
  });
});
