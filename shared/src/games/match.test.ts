import { describe, expect, it } from 'vitest';
import { briscola, briscolaCpuMove, briscolaView, teamOf, type BriscolaState } from './briscola';
import { matchRound, matchWinner, newMatch, recordHand } from './match';
import { rubamazzo, rubamazzoCpuMove, type RubamazzoState, type RubamazzoView } from './rubamazzo';

describe('best of 3', () => {
  it('is off by default', () => {
    expect(newMatch(undefined, 2)).toBeUndefined();
    expect(newMatch({ match: 'single' }, 2)).toBeUndefined();
    expect(newMatch({ match: 'best3' }, 2)).toEqual({ wins: [0, 0], hands: [] });
  });

  it('gives a tied hand to nobody and ends at 2 wins', () => {
    let m = newMatch({ match: 'best3' }, 2)!;
    m = recordHand(m, [72, 48]);
    expect(m.wins).toEqual([1, 0]);
    m = recordHand(m, [60, 60]);
    expect(m.hands[1].winner).toBeNull();
    expect(m.wins).toEqual([1, 0]);
    expect(matchWinner(m)).toBeNull();
    expect(matchRound(m)).toBe(3);
    m = recordHand(m, [20, 100]);
    m = recordHand(m, [61, 59]);
    expect(m.wins).toEqual([2, 1]);
    expect(matchWinner(m)).toBe(0);
    expect(matchRound(m)).toBe(4);
  });

  it('needs a single best player with more than 2 players', () => {
    const m = recordHand(newMatch({ match: 'best3' }, 3)!, [15, 15, 10]);
    expect(m.hands[0].winner).toBeNull();
    expect(recordHand(m, [10, 18, 12]).wins).toEqual([0, 1, 0]);
  });
});

describe('briscola best of 3', () => {
  const play = (players: string[]) => {
    let s: BriscolaState = briscola.setup(players, { match: 'best3', showPoints: false });
    const starters: number[] = [];
    let hands = -1;
    for (let i = 0; i < 2000 && !briscola.result(s); i++) {
      if ((s.match?.hands.length ?? 0) !== hands) {
        hands = s.match!.hands.length;
        starters.push(s.turn);
      }
      const p = briscola.currentPlayer(s)!;
      s = briscola.applyMove(s, { card: briscolaCpuMove(briscolaView(s, p)) }, p);
    }
    return { s, starters };
  };

  it('deals new hands until a team wins 2', () => {
    for (const players of [
      ['a', 'b'],
      ['a', 'b', 'c', 'd'],
    ]) {
      const { s, starters } = play(players);
      const m = s.match!;
      const team = matchWinner(m)!;
      expect(m.wins[team]).toBe(2);
      expect(m.hands.length).toBeGreaterThanOrEqual(2);
      expect(m.hands.every((h) => h.scores[0] + h.scores[1] === 120)).toBe(true);
      expect(briscola.result(s)!.winners).toEqual(players.filter((_, i) => teamOf(i) === team));
      // Each hand is started by the next player.
      expect(starters).toEqual(starters.map((_, k) => k % players.length));
      expect(briscolaView(s, 'a').match).toEqual(m);
    }
  });

  it('keeps a single hand by default', () => {
    const s = briscola.setup(['a', 'b'], { match: 'single', showPoints: false });
    expect(s.match).toBeUndefined();
  });
});

describe('rubamazzo best of 3', () => {
  it('deals new hands until a player wins 2', () => {
    for (const players of [
      ['a', 'b'],
      ['a', 'b', 'c'],
    ]) {
      let s: RubamazzoState = rubamazzo.setup(players, { match: 'best3' });
      expect(s.rules).toEqual({ mustSteal: true, mustTake: true, ownPile: false, redealTable: false });
      for (let i = 0; i < 5000 && !rubamazzo.result(s); i++) {
        const p = rubamazzo.currentPlayer(s)!;
        s = rubamazzo.applyMove(s, rubamazzoCpuMove(rubamazzo.playerView!(s, p) as RubamazzoView), p);
      }
      const m = s.match!;
      const winner = matchWinner(m)!;
      expect(m.wins[winner]).toBe(2);
      expect(m.hands.every((h) => h.scores.reduce((a, b) => a + b, 0) <= 40)).toBe(true);
      expect(rubamazzo.result(s)).toEqual({ winners: [players[winner]] });
      expect(rubamazzo.currentPlayer(s)).toBeNull();
    }
  });
});
