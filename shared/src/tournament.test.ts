import { describe, expect, it } from 'vitest';
import {
  champion,
  decide,
  drawn,
  eliminated,
  newBracket,
  readyMatches,
  tournamentBonus,
  tournamentGames,
  type Bracket,
} from './tournament';

const players = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

/** Plays every ready match, the first player winning. */
const playRound = (b: Bracket) => readyMatches(b).reduce((acc, r) => decide(acc, r.round, r.index, r.match.a!), b);

describe('tournament', () => {
  it('builds a bracket of 8 for 6 players, with 2 byes far apart', () => {
    const b = newBracket(players(6));
    expect(b.map((r) => r.length)).toEqual([4, 2, 1]);
    expect(b[0].filter((m) => m.b === null).map((m) => m.a)).toEqual(['p0', 'p3']);
    // The byes moved on already, to different semifinals.
    expect(b[1].map((m) => [m.a, m.b])).toEqual([
      ['p0', null],
      ['p3', null],
    ]);
    expect(readyMatches(b).map((r) => [r.match.a, r.match.b])).toEqual([
      ['p1', 'p2'],
      ['p4', 'p5'],
    ]);
  });

  it('builds a bracket of 16 for 14 players, with 2 byes', () => {
    const b = newBracket(players(14));
    expect(b.map((r) => r.length)).toEqual([8, 4, 2, 1]);
    expect(b[0].filter((m) => m.b === null)).toHaveLength(2);
    expect(readyMatches(b)).toHaveLength(6);
    expect(new Set(b[0].flatMap((m) => [m.a, m.b]).filter(Boolean)).size).toBe(14);
  });

  it('plays through to a champion', () => {
    for (const n of [6, 14]) {
      let b = newBracket(players(n));
      let rounds = 0;
      while (!champion(b)) {
        b = playRound(b);
        rounds++;
      }
      expect(rounds).toBe(n === 6 ? 3 : 4);
      expect(eliminated(b)).toHaveLength(n - 1);
      expect(eliminated(b)).not.toContain(champion(b));
    }
  });

  it('only lets a player of the match win it, once', () => {
    const b = newBracket(players(6));
    expect(decide(b, 0, 1, 'p0')).toBe(b);
    const won = decide(b, 0, 1, 'p2');
    expect(won[1][0].b).toBe('p2');
    expect(decide(won, 0, 1, 'p1')).toBe(won);
  });

  it('counts draws and keeps the match open', () => {
    const b = drawn(drawn(newBracket(players(6)), 0, 1), 0, 1);
    expect(b[0][1]).toMatchObject({ draws: 2, winner: null });
    expect(readyMatches(b)).toHaveLength(2);
  });

  it('gives the bonus only for games of a minute on average', () => {
    expect(tournamentBonus(6, 3, 180)).toBe(25);
    expect(tournamentBonus(14, 4, 240)).toBe(50);
    expect(tournamentBonus(14, 4, 100)).toBe(0);
  });

  it('is played with the games for two', () => {
    expect(tournamentGames()).toContain('tictactoe');
    expect(tournamentGames()).not.toContain('snake');
  });
});
