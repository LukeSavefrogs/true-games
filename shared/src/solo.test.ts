import { describe, expect, it } from 'vitest';
import { SOLO_GAMES } from './registry';
import { checkSoloResult, SOLO_MAX_SECONDS, SOLO_RULES } from './solo';

const result = { id: 'abcdef123456', gameId: 'snake', level: 'classic', won: false, score: 20, seconds: 90 };

describe('checkSoloResult', () => {
  it('has rules for every single-player game', () => {
    for (const id of SOLO_GAMES) expect(SOLO_RULES[id]).toBeDefined();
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
    expect(checkSoloResult({ ...result, gameId: 'tris' })).toBeNull();
    expect(checkSoloResult({ ...result, level: 'turbo' })).toBeNull();
    expect(checkSoloResult({ ...result, level: null })).toBeNull();
    expect(checkSoloResult({ ...result, score: -1 })).toBeNull();
    expect(checkSoloResult({ ...result, seconds: 1.5 })).toBeNull();
  });

  it('rejects impossible results', () => {
    // Snake can't be won, and can't eat a fruit faster than its quickest step.
    expect(checkSoloResult({ ...result, won: true })).toBeNull();
    expect(checkSoloResult({ ...result, score: 200, seconds: 5 })).toBeNull();
    expect(checkSoloResult({ ...result, score: 1000, seconds: 3600 })).toBeNull();
  });
});
