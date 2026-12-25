import { describe, expect, it } from 'vitest';
import { SOLO_RESULT_GAMES } from './registry';
import { checkSoloResult, fitSoloBudget, SOLO_MAX_SECONDS, SOLO_RULES } from './solo';

const result = { id: 'abcdef123456', gameId: 'snake', level: 'classic', won: false, score: 20, seconds: 90 };

describe('checkSoloResult', () => {
  it('has rules for every single-player game', () => {
    for (const id of SOLO_RESULT_GAMES) expect(SOLO_RULES[id]).toBeDefined();
  });

  it('accepts a valid result', () => {
    expect(checkSoloResult(result)).toEqual(result);
  });

  it('cuts very long games', () => {
    expect(checkSoloResult({ ...result, seconds: 5 * 60 * 60 })?.seconds).toBe(SOLO_MAX_SECONDS);
  });

  it('rejects malformed results', () => {
    expect(checkSoloResult(null)).toBeNull();
    expect(checkSoloResult({ ...result, id: 'x' })).toBeNull();
    expect(checkSoloResult({ ...result, gameId: 'tictactoe' })).toBeNull();
    expect(checkSoloResult({ ...result, level: 'turbo' })).toBeNull();
    expect(checkSoloResult({ ...result, level: null })).toBeNull();
    expect(checkSoloResult({ ...result, score: -1 })).toBeNull();
    expect(checkSoloResult({ ...result, seconds: 1.5 })).toBeNull();
  });

  it('accepts a solved Sudoku, but not an impossible one', () => {
    const sudoku = { ...result, gameId: 'sudoku', level: 'master', won: true, score: 55, seconds: 900 };
    expect(checkSoloResult(sudoku)).toEqual(sudoku);
    expect(checkSoloResult({ ...sudoku, level: 'classic' })).toBeNull();
    expect(checkSoloResult({ ...sudoku, score: 82 })).toBeNull();
    expect(checkSoloResult({ ...sudoku, seconds: 10 })).toBeNull();
    // A win fills the grid, and not in no time (it would top the records).
    expect(checkSoloResult({ ...sudoku, score: 0, seconds: 0 })).toBeNull();
    expect(checkSoloResult({ ...sudoku, seconds: 40 })).toBeNull();
    expect(checkSoloResult({ ...sudoku, won: false, score: 0, seconds: 0 })).not.toBeNull();
  });

  it('accepts a Solitario game alone, but not an impossible win', () => {
    const sol = { ...result, gameId: 'solitaire', level: '3', won: true, score: 52, seconds: 400 };
    expect(checkSoloResult(sol)).toEqual(sol);
    expect(checkSoloResult({ ...sol, won: false, score: 20 })).not.toBeNull();
    expect(checkSoloResult({ ...sol, level: '2' })).toBeNull();
    expect(checkSoloResult({ ...sol, score: 40 })).toBeNull();
    expect(checkSoloResult({ ...sol, seconds: 10 })).toBeNull();
    expect(checkSoloResult({ ...sol, won: false, score: 53 })).toBeNull();
  });

  it('accepts a Gioco del 15 game, but not an impossible solve', () => {
    const fifteen = { ...result, gameId: 'fifteen', level: null, won: true, score: 180, seconds: 150 };
    expect(checkSoloResult(fifteen)).toEqual(fifteen);
    expect(checkSoloResult({ ...fifteen, won: false, score: 0, seconds: 0 })).not.toBeNull();
    expect(checkSoloResult({ ...fifteen, level: 'hard' })).toBeNull();
    // No shuffle is solved in fewer moves, nor in no time.
    expect(checkSoloResult({ ...fifteen, score: 10 })).toBeNull();
    expect(checkSoloResult({ ...fifteen, score: 30, seconds: 2 })).toBeNull();
    expect(checkSoloResult({ ...fifteen, score: 5000, seconds: 100 })).toBeNull();
  });

  it('accepts an Acchiappa la talpa game, but not impossible points or a timed game too long', () => {
    const mole = { ...result, gameId: 'mole', level: 'medium', won: false, score: 180, seconds: 60 };
    expect(checkSoloResult(mole)).toEqual(mole);
    expect(checkSoloResult({ ...mole, level: 'lives', seconds: 300 })).not.toBeNull();
    expect(checkSoloResult({ ...mole, level: null })).toBeNull();
    expect(checkSoloResult({ ...mole, won: true })).toBeNull();
    expect(checkSoloResult({ ...mole, seconds: 300 })).toBeNull();
    expect(checkSoloResult({ ...mole, score: 5000 })).toBeNull();
  });

  it('accepts a Blocks game, but not points faster than the pieces can fall', () => {
    const blocks = { ...result, gameId: 'blocks', level: 'easy', won: false, score: 12000, seconds: 600 };
    expect(checkSoloResult(blocks)).toEqual(blocks);
    expect(checkSoloResult({ ...blocks, level: null })).toBeNull();
    expect(checkSoloResult({ ...blocks, won: true })).toBeNull();
    expect(checkSoloResult({ ...blocks, score: 1_000_000, seconds: 10 })).toBeNull();
  });

  it('accepts a Block Puzzle game on a known board, but not impossible points', () => {
    const puzzle = { ...result, gameId: 'blockpuzzle', level: '9', won: false, score: 2500, seconds: 600 };
    expect(checkSoloResult(puzzle)).toEqual(puzzle);
    expect(checkSoloResult({ ...puzzle, level: '7' })).toBeNull();
    expect(checkSoloResult({ ...puzzle, level: null })).toBeNull();
    expect(checkSoloResult({ ...puzzle, won: true })).toBeNull();
    expect(checkSoloResult({ ...puzzle, score: 900_000, seconds: 10 })).toBeNull();
  });

  it('accepts a Brick Breaker game, but not impossible points', () => {
    const bricks = { ...result, gameId: 'brickbreaker', level: 'hard', won: false, score: 8000, seconds: 300 };
    expect(checkSoloResult(bricks)).toEqual(bricks);
    expect(checkSoloResult({ ...bricks, level: null })).toBeNull();
    expect(checkSoloResult({ ...bricks, won: true })).toBeNull();
    expect(checkSoloResult({ ...bricks, seconds: 2 })).toBeNull();
  });

  it('accepts the levels cleared only where there are any, with the points they give', () => {
    const bricks = { ...result, gameId: 'brickbreaker', level: 'hard', won: false, score: 8000, seconds: 300 };
    expect(checkSoloResult({ ...bricks, cleared: 5 })).toEqual({ ...bricks, cleared: 5 });
    expect(checkSoloResult({ ...bricks, cleared: 15 })).toBeNull();
    for (const cleared of [-1, 1.5, '5']) expect(checkSoloResult({ ...bricks, cleared })).toBeNull();
    expect(checkSoloResult({ ...result, cleared: 1 })).toBeNull();
  });

  it('rejects impossible results', () => {
    // Snake can't be won, and can't eat a fruit faster than its quickest step.
    expect(checkSoloResult({ ...result, won: true })).toBeNull();
    expect(checkSoloResult({ ...result, score: 200, seconds: 5 })).toBeNull();
    expect(checkSoloResult({ ...result, score: 1000, seconds: 3600 })).toBeNull();
  });
});

describe('fitSoloBudget', () => {
  it('keeps games while their play time fits in the real time', () => {
    const games = [{ seconds: 60 }, { seconds: 100 }, { seconds: 30 }];
    expect(fitSoloBudget(games, 100)).toEqual({ accepted: [games[0], games[2]], rejected: [games[1]] });
    expect(fitSoloBudget(games, 1000).rejected).toEqual([]);
  });
});
