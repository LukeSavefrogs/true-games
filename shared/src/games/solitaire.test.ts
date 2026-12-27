import { describe, expect, it } from 'vitest';
import {
  solAutoTarget,
  solCanFinish,
  solCanMove,
  solComplete,
  solCpuMove,
  solDeal,
  solDrawCards,
  solFinish,
  solFinishSteps,
  solFoundationCount,
  solHasMoves,
  solitaire,
  solitaireSetup,
  solitaireView,
  solMoveCards,
  solShuffle,
  solSoloMove,
  solSoloSetup,
  solSoloView,
  SOL_HIDDEN,
  SOL_POINTS,
  SOL_STUCK_GRACE_SECONDS,
  SOL_TIMED_MINUTES,
  SOLITAIRE_OPTIONS,
  type SolBoard,
  type SolCard,
  type SolCpuLevel,
  type SolitaireState,
} from './solitaire';
import { seededRng } from '../random';

/** Card by rank and suit (0 hearts, 1 diamonds, 2 spades, 3 clubs). */
const card = (rank: number, suit: number): SolCard => suit * 13 + rank - 1;

/** An empty board to arrange by hand. */
function emptyBoard(draw: 1 | 3 = 1): SolBoard {
  return {
    draw,
    stock: [],
    waste: [],
    foundations: [0, 0, 0, 0],
    tableau: Array.from({ length: 7 }, () => ({ down: [], up: [] })),
    score: 0,
    moves: 0,
    idleDraws: 0,
  };
}

/** Every card exactly once, wherever it is. */
function allCards(b: SolBoard): SolCard[] {
  const found = b.foundations.flatMap((n, suit) => Array.from({ length: n }, (_, i) => card(i + 1, suit)));
  return [...b.stock, ...b.waste, ...found, ...b.tableau.flatMap((c) => [...c.down, ...c.up])].sort((a, b) => a - b);
}

describe('deal', () => {
  it('deals 28 cards to the tableau, one face up per column, and 24 to the stock', () => {
    const b = solDeal(solShuffle(seededRng(1)), 1);
    expect(b.tableau.map((c) => c.down.length)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(b.tableau.every((c) => c.up.length === 1)).toBe(true);
    expect(b.stock).toHaveLength(24);
    expect(allCards(b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
  });

  it('gives both players the same deal', () => {
    const s = solitaireSetup(['a', 'b'], { draw: '1', time: '5' }, 0, seededRng(2));
    expect(s.boards[0].board).toEqual(s.boards[1].board);
    expect(s.boards[0].board).not.toBe(s.boards[1].board);
  });
});

describe('moves', () => {
  it('stacks down by alternating colors, and only kings in empty columns', () => {
    const b = emptyBoard();
    b.tableau[0].up = [card(8, 2)];
    b.tableau[1].up = [card(7, 0)];
    b.tableau[2].up = [card(7, 3)];
    b.tableau[3].up = [card(13, 1)];
    b.tableau[4].down = [card(2, 2)];
    b.tableau[4].up = [card(12, 2)];
    expect(solCanMove(b, 't1', 't0', 1)).toBe(true);
    expect(solCanMove(b, 't2', 't0', 1)).toBe(false);
    expect(solCanMove(b, 't1', 't5', 1)).toBe(false);
    expect(solCanMove(b, 't3', 't5', 1)).toBe(true);
    // The queen uncovers a card: +5.
    const next = solMoveCards(b, 't4', 't3', 1);
    expect(next.tableau[4].up).toEqual([card(2, 2)]);
    expect(next.score).toBe(SOL_POINTS.reveal);
  });

  it('builds the foundations by suit from the ace', () => {
    const b = emptyBoard();
    b.waste = [card(2, 0), card(1, 0)];
    expect(solCanMove(b, 'w', 'f', 1)).toBe(true);
    expect(solCanMove(b, 'w', 'f1', 1)).toBe(false);
    const next = solMoveCards(b, 'w', 'f', 1);
    expect(next.foundations).toEqual([1, 0, 0, 0]);
    expect(solCanMove(next, 'w', 'f0', 1)).toBe(true);
    expect(next.score).toBe(SOL_POINTS.toFoundation);
  });

  it('moves a whole run and takes cards back from the foundations at a cost', () => {
    const b = emptyBoard();
    b.foundations = [5, 0, 0, 0];
    b.tableau[0].up = [card(9, 2), card(8, 1), card(7, 3)];
    b.tableau[1].up = [card(10, 0)];
    b.tableau[2].up = [card(6, 2)];
    b.score = 30;
    expect(solCanMove(b, 't0', 't1', 3)).toBe(true);
    expect(solCanMove(b, 't0', 't1', 2)).toBe(false);
    const back = solMoveCards(b, 'f0', 't2', 1);
    expect(back.tableau[2].up).toEqual([card(6, 2), card(5, 0)]);
    expect(back.score).toBe(30 + SOL_POINTS.foundationToTableau);
  });

  it('draws one or three cards and turns the waste over with a penalty', () => {
    const b = emptyBoard(3);
    b.stock = [card(1, 0), card(2, 0), card(3, 0), card(4, 0)];
    b.score = 50;
    let next = solDrawCards(b);
    expect(next.waste).toEqual([card(4, 0), card(3, 0), card(2, 0)]);
    next = solDrawCards(solDrawCards(next));
    expect(next.stock).toEqual([card(1, 0), card(2, 0), card(3, 0), card(4, 0)]);
    expect(next.score).toBe(50 + SOL_POINTS.recycle[3]);
    // Never below zero.
    expect(solDrawCards(solDrawCards({ ...emptyBoard(1), stock: [card(1, 0)] })).score).toBe(0);
  });

  it('finishes by itself when every card is face up', () => {
    const b = emptyBoard(1);
    b.foundations = [12, 13, 13, 12];
    b.tableau[0].up = [card(13, 0)];
    b.stock = [card(13, 3)];
    expect(solCanFinish(b)).toBe(true);
    expect(solCanFinish({ ...b, draw: 3 })).toBe(false);
    b.tableau[1].down = [card(5, 1)];
    expect(solCanFinish(b)).toBe(false);
  });

  it('finishes one card at a time, always from the top of a column or from the deck', () => {
    const b = emptyBoard(1);
    b.foundations = [10, 11, 10, 11];
    b.tableau[0].up = [card(13, 0), card(12, 2), card(11, 0)];
    b.tableau[1].up = [card(13, 2), card(12, 0), card(11, 2)];
    b.waste = [card(13, 1), card(12, 1)];
    b.stock = [card(12, 3), card(13, 3)].map(() => SOL_HIDDEN);
    const steps = solFinishSteps(b);
    expect(steps).toHaveLength(solFinish(b).autoPlayed!);
    let before = b;
    for (const { card: c, from, board } of steps) {
      if (from.startsWith('t')) expect(before.tableau[Number(from[1])].up.at(-1)).toBe(c);
      expect(solFoundationCount(board)).toBe(solFoundationCount(before) + 1);
      before = board;
    }
    expect(steps.map((s) => s.from)).toEqual(['t0', 't1', 't1', 'w', 't0', 's', 't0', 'w', 't1', 's']);
    expect(solComplete(before)).toBe(true);
    expect([...before.stock, ...before.waste, ...before.tableau.flatMap((c) => c.up)]).toEqual([]);
  });

  it('sends a double-tapped card to its foundation, else to a column', () => {
    const b = emptyBoard();
    b.foundations = [1, 0, 0, 0];
    b.tableau[0].up = [card(2, 0)];
    b.tableau[1].up = [card(3, 2)];
    b.tableau[2].up = [card(13, 2)];
    expect(solAutoTarget(b, 't0', 1)).toBe('f0');
    b.foundations = [0, 0, 0, 0];
    expect(solAutoTarget(b, 't0', 1)).toBe('t1');
    // A king already at the bottom of its column stays there.
    expect(solAutoTarget(b, 't2', 1)).toBe(null);
  });
});

describe('race', () => {
  const setup = (time = '5') => solitaireSetup(['a', 'b'], { draw: '1', time }, Date.now(), seededRng(3));

  it('reads the options', () => {
    const labels = SOLITAIRE_OPTIONS.find((o) => o.id === 'time')!.choices!.map((c) => c.label);
    for (const m of SOL_TIMED_MINUTES) expect(labels.some((l) => l.includes(`${m} minutes`))).toBe(true);
    expect(setup('3').minutes).toBe(3);
    expect(setup('free').minutes).toBe(null);
    expect(setup('free').deadline).toBe(null);
  });

  it('plays the two boards apart and undoes a move', () => {
    let s = setup();
    const check = solitaire.checkMove(s, { type: 'draw' }, 'a');
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    s = solitaire.applyMove(s, check.move, 'a');
    expect(s.boards[0].board.waste).toHaveLength(1);
    expect(s.boards[1].board.waste).toHaveLength(0);
    expect(solitaire.checkMove(s, { type: 'undo' }, 'b').ok).toBe(false);
    s = solitaire.applyMove(s, { type: 'undo' }, 'a');
    expect(s.boards[0].board.waste).toHaveLength(0);
    expect(s.boards[0].board.stock).toEqual(s.boards[1].board.stock);
  });

  it('refuses moves that are not valid', () => {
    const s = setup();
    for (const bad of [
      null,
      {},
      { type: 'move', from: 't9', to: 't0', count: 1 },
      { type: 'move', from: 'w', to: 't0', count: 1 },
      { type: 'finish' },
    ]) {
      expect(solitaire.checkMove(s, bad, 'a').ok).toBe(false);
    }
    expect(solitaire.checkMove(s, { type: 'draw' }, 'c').ok).toBe(false);
  });

  it('hides face-down cards, the stock and the opponent board', () => {
    const s = setup();
    const v = solitaireView(s, 'b');
    expect(v.me).toBe(1);
    expect(v.board!.stock.every((c) => c === SOL_HIDDEN)).toBe(true);
    expect(v.board!.tableau[6].down).toEqual(Array(6).fill(SOL_HIDDEN));
    expect(v.board!.tableau[6].up).toEqual(s.boards[1].board.tableau[6].up);
    expect(Object.keys(v.progress[0]).sort()).toEqual(['foundations', 'score', 'stuck']);
    expect(v.timeLeft).toBeGreaterThan(0);
  });

  it('ends at once when someone completes the foundations', () => {
    let s = setup();
    const board = { ...emptyBoard(), foundations: [13, 13, 13, 12] as SolBoard['foundations'] };
    board.tableau[0].up = [card(13, 3)];
    s = { ...s, boards: [s.boards[0], { board, undo: [], stuck: false }] };
    s = solitaire.applyMove(s, { type: 'finish' }, 'b');
    expect(solitaire.result(s)).toEqual({ winners: ['b'] });
    expect(s.reason).toBe('complete');
  });

  it('in the timed challenge the higher score wins when time is up, equal scores tie', () => {
    let s = setup('3');
    s.boards[0].board.score = 40;
    s.boards[1].board.score = 55;
    expect(solitaire.expire!(s, s.deadline! - 1).winners).toBe(null);
    expect(solitaire.result(solitaire.expire!(s, s.deadline!))).toEqual({ winners: ['b'] });
    s = setup('3');
    expect(solitaire.result(solitaire.expire!(s, s.deadline!))).toEqual({ winners: [] });
  });

  /** A board with no move left: a 5 of spades on a face-down card, nothing to draw. */
  function stuckBoard(foundations: SolBoard['foundations']): SolBoard {
    const b = { ...emptyBoard(), foundations };
    b.tableau[0] = { down: [card(9, 1)], up: [card(5, 2)] };
    return b;
  }

  it('refuses "no more moves" while there is still a useful move', () => {
    const s = setup('free');
    const b = stuckBoard([0, 0, 0, 0]);
    expect(solHasMoves(b)).toBe(false);
    // A card in the deck that fits a column (4 of hearts on the 5 of spades) is a move.
    expect(solHasMoves({ ...b, stock: [card(2, 3), card(4, 0), card(3, 3)] })).toBe(true);
    expect(solHasMoves({ ...b, draw: 3, stock: [card(4, 0), card(2, 3), card(3, 3), card(5, 3)] })).toBe(true);
    // An ace on top of a column is a move too.
    expect(
      solHasMoves({
        ...b,
        foundations: [4, 0, 0, 0],
        tableau: b.tableau.map((c, i) => (i === 1 ? { down: [], up: [card(5, 0)] } : c)),
      }),
    ).toBe(true);
    expect(
      solitaire.checkMove({ ...s, boards: [{ board: b, undo: [], stuck: false }, s.boards[1]] }, { type: 'stuck' }, 'a')
        .ok,
    ).toBe(true);
  });

  it('in free time a stuck player waits a grace, then the most cards on the foundations win', () => {
    let s = setup('free');
    s = {
      ...s,
      boards: [
        { board: { ...stuckBoard([3, 0, 0, 0]), stock: [card(13, 3)] }, undo: [], stuck: false },
        { board: stuckBoard([1, 0, 0, 0]), undo: [], stuck: false },
      ],
    };
    // Drawing the king: it fits the empty columns, so there is a move.
    expect(solitaire.checkMove(s, { type: 'stuck' }, 'a').ok).toBe(false);
    s.boards[0].board.stock = [];
    s = solitaire.applyMove(s, { type: 'stuck' }, 'a');
    expect(s.winners).toBe(null);
    expect(s.deadline! - Date.now()).toBeLessThanOrEqual(SOL_STUCK_GRACE_SECONDS * 1000);
    expect(solitaire.result(solitaire.expire!(s, s.deadline!))).toEqual({ winners: ['a'] });
    // Both stuck: over at once.
    const both = solitaire.applyMove(s, { type: 'stuck' }, 'b');
    expect(solitaire.result(both)).toEqual({ winners: ['a'] });
  });

  it('shows spectators the race but no board', () => {
    const v = solitaireView(setup(), null);
    expect(v.me).toBe(-1);
    expect(v.board).toBe(null);
    expect(v.progress).toHaveLength(2);
  });
});

describe('computer', () => {
  /** Plays a board alone with the computer until it completes it or gives up (accepted by the rules). */
  function playAlone(seed: number, level: SolCpuLevel, draw: 1 | 3) {
    const rng = seededRng(seed);
    let s: SolitaireState = solitaireSetup(['cpu', 'x'], { draw: String(draw), time: 'free' }, 0, rng);
    for (let i = 0; i < 2000; i++) {
      const move = solCpuMove(s.boards[0].board, level, rng);
      const check = solitaire.checkMove(s, move, 'cpu');
      expect(check.ok, JSON.stringify(move)).toBe(true);
      if (!check.ok) break;
      s = solitaire.applyMove(s, check.move, 'cpu');
      expect(allCards(s.boards[0].board)).toHaveLength(52);
      if (s.winners || s.boards[0].stuck) break;
    }
    expect(s.winners !== null || s.boards[0].stuck).toBe(true);
    return s.boards[0].board;
  }

  it('always ends, without losing cards, and wins some deals', () => {
    let wins = 0;
    for (let seed = 1; seed <= 30; seed++) {
      for (const level of ['easy', 'hard'] as const) {
        if (solComplete(playAlone(seed, level, 1))) wins++;
      }
    }
    expect(wins).toBeGreaterThan(0);
  });

  it('plays drawing three cards too', () => {
    for (let seed = 1; seed <= 10; seed++) playAlone(seed, 'medium', 3);
  });
});

describe('single player', () => {
  it('deals one board with the chosen draw and no clock', () => {
    const s = solSoloSetup(3, seededRng(4));
    expect(s.player.board.draw).toBe(3);
    expect(allCards(s.player.board)).toEqual(Array.from({ length: 52 }, (_, i) => i));
    const v = solSoloView(s, 'you');
    expect(v).toMatchObject({ players: ['you'], me: 0, timeLeft: null, winners: null, canUndo: false });
    expect(v.progress).toHaveLength(1);
    expect(v.board!.stock.every((c) => c === SOL_HIDDEN)).toBe(true);
  });

  it('plays the moves the rules accept, with undo', () => {
    let s = solSoloSetup(1, seededRng(5));
    expect(solSoloMove(s, { type: 'move', from: 'w', to: 't0', count: 1 }).ok).toBe(false);
    const drawn = solSoloMove(s, { type: 'draw' });
    if (!drawn.ok) throw new Error(drawn.error);
    s = drawn.state;
    expect(s.player.board.waste).toHaveLength(1);
    expect(solSoloView(s, 'you').canUndo).toBe(true);
    const undone = solSoloMove(s, { type: 'undo' });
    expect(undone.ok && undone.state.player.board.waste).toHaveLength(0);
  });

  it('is won by completing the foundations, lost by giving up with no moves', () => {
    const b = emptyBoard();
    b.foundations = [13, 13, 13, 12];
    b.tableau[0].up = [card(13, 3)];
    const won = solSoloMove({ player: { board: b, undo: [], stuck: false }, over: null }, { type: 'finish' });
    expect(won.ok && won.state.over).toBe('won');
    expect(won.ok && solSoloView(won.state, 'you').winners).toEqual([0]);

    const stuck = { ...emptyBoard(), foundations: [0, 0, 0, 0] as SolBoard['foundations'] };
    stuck.tableau[0] = { down: [card(9, 1)], up: [card(5, 2)] };
    const lost = solSoloMove({ player: { board: stuck, undo: [], stuck: false }, over: null }, { type: 'stuck' });
    expect(lost.ok && lost.state.over).toBe('lost');
    expect(lost.ok && solSoloMove(lost.state, { type: 'undo' }).ok).toBe(false);
    // With moves left, giving up is refused.
    expect(solSoloMove(solSoloSetup(1, seededRng(6)), { type: 'stuck' }).ok).toBe(false);
  });
});
