import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LUDO_BASE,
  LUDO_HOME,
  ludo,
  ludoCpuMove,
  ludoIsSafe,
  ludoLegalTokens,
  ludoSquare,
  type LudoState,
} from './ludo';

/** Makes the next die roll return `value`. */
const nextRoll = (value: number) => vi.spyOn(Math, 'random').mockReturnValueOnce((value - 1) / 6);

const state = (over: Partial<LudoState> = {}): LudoState => ({ ...ludo.setup(['a', 'b']), ...over });

const apply = (s: LudoState, move: unknown) => {
  const player = ludo.currentPlayer(s)!;
  const check = ludo.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return ludo.applyMove(s, check.move, player);
};

afterEach(() => vi.restoreAllMocks());

describe('ludo board', () => {
  it('maps progress to track squares', () => {
    expect(ludoSquare(0, 0)).toBe(0);
    expect(ludoSquare(1, 0)).toBe(13);
    expect(ludoSquare(3, 50)).toBe(37);
  });

  it('makes start squares safe', () => {
    expect([0, 13, 26, 39].every(ludoIsSafe)).toBe(true);
    expect(ludoIsSafe(5)).toBe(false);
  });

  it('uses opposite colors with two players', () => {
    expect(ludo.setup(['a', 'b']).colors).toEqual([0, 2]);
    expect(ludo.setup(['a', 'b', 'c']).colors).toEqual([0, 1, 2]);
    expect(ludo.setup(['a', 'b', 'c', 'd', 'e']).players).toHaveLength(4);
  });
});

describe('ludo moves', () => {
  it('leaves the base only with a 6', () => {
    expect(ludoLegalTokens(state({ dice: 5 }))).toEqual([]);
    expect(ludoLegalTokens(state({ dice: 6 }))).toEqual([0, 1, 2, 3]);
  });

  it('needs an exact roll to get home', () => {
    const tokens = [[54, LUDO_HOME, LUDO_HOME, LUDO_HOME], Array(4).fill(LUDO_BASE)];
    expect(ludoLegalTokens(state({ tokens, dice: 3 }))).toEqual([]);
    expect(ludoLegalTokens(state({ tokens, dice: 2 }))).toEqual([0]);
  });

  it('passes the turn when no token can move', () => {
    nextRoll(5);
    const s = apply(state(), { type: 'roll' });
    expect(s.turn).toBe(1);
    expect(s.dice).toBeNull();
    expect(s.last).toEqual({ player: 0, value: 5, event: 'nessuna-mossa' });
  });

  it('rolls again after a 6', () => {
    nextRoll(6);
    let s = apply(state(), { type: 'roll' });
    expect(s.dice).toBe(6);
    s = apply(s, { type: 'move', token: 2 });
    expect(s.tokens[0][2]).toBe(0);
    expect(s.last?.event).toBe('uscita');
    expect(s.turn).toBe(0);
    expect(s.dice).toBeNull();
  });

  it('passes the turn after three 6s', () => {
    nextRoll(6);
    const s = apply(
      state({
        sixes: 2,
        tokens: [
          [3, -1, -1, -1],
          [-1, -1, -1, -1],
        ],
      }),
      { type: 'roll' },
    );
    expect(s.turn).toBe(1);
    expect(s.last?.event).toBe('tre-sei');
  });

  it('captures opponents on normal squares', () => {
    // Player 1 has color 2: progress 31 is square 5.
    const s = apply(
      state({
        dice: 2,
        tokens: [
          [3, -1, -1, -1],
          [31, -1, -1, -1],
        ],
      }),
      { type: 'move', token: 0 },
    );
    expect(s.tokens).toEqual([
      [5, -1, -1, -1],
      [LUDO_BASE, -1, -1, -1],
    ]);
    expect(s.last?.event).toBe('mangiata');
    expect(s.turn).toBe(1);
  });

  it('does not capture on safe squares', () => {
    // Progress 39 of color 2 is square 13, a start square.
    const s = apply(
      state({
        dice: 2,
        tokens: [
          [11, -1, -1, -1],
          [39, -1, -1, -1],
        ],
      }),
      { type: 'move', token: 0 },
    );
    expect(s.tokens[1][0]).toBe(39);
  });

  it('ends the game when all tokens are home', () => {
    const tokens = [[54, LUDO_HOME, LUDO_HOME, LUDO_HOME], Array(4).fill(LUDO_BASE)];
    const s = apply(state({ dice: 2, tokens }), { type: 'move', token: 0 });
    expect(s.winner).toBe(0);
    expect(ludo.result(s)).toEqual({ winners: ['a'] });
    expect(ludo.currentPlayer(s)).toBeNull();
  });

  it('rejects invalid moves', () => {
    const s = state();
    expect(ludo.checkMove(s, { type: 'roll' }, 'b')).toEqual({ ok: false, error: 'Non è il tuo turno' });
    expect(ludo.checkMove(s, { type: 'move', token: 0 }, 'a')).toEqual({ ok: false, error: 'Prima tira il dado' });
    expect(ludo.checkMove({ ...s, dice: 6 }, { type: 'roll' }, 'a')).toEqual({
      ok: false,
      error: 'Devi prima muovere una pedina',
    });
    expect(ludo.checkMove({ ...s, dice: 6 }, { type: 'move', token: 4 }, 'a')).toEqual({
      ok: false,
      error: 'Pedina non valida',
    });
    expect(ludo.checkMove({ ...s, dice: 5 }, { type: 'move', token: 0 }, 'a')).toEqual({
      ok: false,
      error: 'Questa pedina non può muoversi',
    });
    expect(ludo.checkMove(s, { type: 'jump' }, 'a')).toEqual({ ok: false, error: 'Mossa non valida' });
  });
});

describe('ludo CPU', () => {
  it('rolls when it must', () => {
    expect(ludoCpuMove(state())).toEqual({ type: 'roll' });
  });

  it('prefers capturing', () => {
    const s = state({
      dice: 2,
      tokens: [
        [3, 20, -1, -1],
        [31, -1, -1, -1],
      ],
    });
    expect(ludoCpuMove(s)).toEqual({ type: 'move', token: 0 });
  });
});
