import { describe, expect, it } from 'vitest';
import {
  marathonGames,
  marathonNext,
  marathonOutcome,
  marathonPicker,
  marathonWins,
  newMarathon,
  pickGame,
  recordMarathonGame,
  type Marathon,
} from './marathon';

const P = ['a', 'b'];
const full = (length: 3 | 5): Marathon<string> => ({
  ...newMarathon<string>(length),
  picks: ['tris', 'forza4', 'memory', 'scopa', 'rps'].slice(0, length),
});
const play = (m: Marathon<string>, ...winners: (string | null)[]) =>
  winners.reduce((acc, w) => recordMarathonGame(acc, w === null ? [] : [w]), m);

describe('marathon', () => {
  it('drafts from the games for two players only', () => {
    const ids = marathonGames();
    expect(ids).toContain('tris');
    expect(ids).toContain('briscola');
    expect(ids).not.toContain('snake');
    // Nobody can win it.
    expect(ids).not.toContain('drawpass');
  });

  it('alternates the picks and refuses repeated or unknown games', () => {
    let m = newMarathon<string>(3);
    expect(marathonPicker(m, P)).toBe('a');
    m = pickGame(m, 'tris', ['tris', 'forza4', 'memory']) as Marathon<string>;
    expect(marathonPicker(m, P)).toBe('b');
    expect(pickGame(m, 'tris', ['tris'])).toMatch(/già stato scelto/);
    expect(pickGame(m, 'ludo', ['tris'])).toMatch(/non si può/);
    m = pickGame(pickGame(m, 'forza4', ['forza4']) as Marathon<string>, 'memory', ['memory']) as Marathon<string>;
    expect(marathonPicker(m, P)).toBeNull();
    expect(pickGame(m, 'scopa', ['scopa'])).toMatch(/già stati scelti/);
  });

  it('plays the queue in order', () => {
    const m = full(3);
    expect(marathonNext(newMarathon(3))).toBeNull();
    expect(marathonNext(m)).toBe('tris');
    expect(marathonNext(play(m, 'a'))).toBe('forza4');
  });

  it('ends once the leader cannot be caught', () => {
    expect(marathonOutcome(play(full(3), 'a'))).toBeNull();
    expect(marathonOutcome(play(full(3), 'a', 'a'))).toEqual({ winner: 'a' });
    expect(marathonNext(play(full(3), 'a', 'a'))).toBeNull();
    expect(marathonOutcome(play(full(5), 'b', 'a', 'b'))).toBeNull();
    expect(marathonOutcome(play(full(5), 'b', 'b', 'b'))).toEqual({ winner: 'b' });
  });

  it('counts draws for nobody', () => {
    const m = play(full(3), null, 'a');
    expect(marathonWins(m, P)).toEqual({ a: 1, b: 0 });
    expect(marathonOutcome(m)).toBeNull();
    expect(marathonOutcome(play(m, 'b'))).toEqual({ winner: null });
    expect(marathonOutcome(play(m, null))).toEqual({ winner: 'a' });
    expect(marathonOutcome(play(full(3), 'a', null))).toBeNull();
  });

  it('ignores computer partners in the winners', () => {
    const m = recordMarathonGame(recordMarathonGame(full(3), ['a', 'cpu1']), ['cpu1', 'cpu2']);
    expect(m.results).toEqual(['a', null]);
    expect(recordMarathonGame(full(3), ['a', 'b']).results).toEqual([null]);
  });
});
