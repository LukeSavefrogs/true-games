import { describe, expect, it } from 'vitest';
import { outcomeFor, type TurnBasedGame } from '../game';
import { burraco, type BurracoState, type BurracoView } from './burraco';
import { checkers } from './checkers';
import { DRAW_OFFER_GAP, drawVerdict, type EarlyEndState } from './earlyEnd';
import { goose } from './goose';
import { LUDO_BASE, ludo } from './ludo';
import { scopa } from './scopa';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

/** Plays a move from outside, which must be allowed. */
function play<S, M>(game: TurnBasedGame<S, M>, s: S, player: string, move: unknown): S {
  const check = game.checkMove(s, move, player);
  if (!check.ok) throw new Error(check.error);
  return game.applyMove(s, check.move, player);
}

const error = <S, M>(game: TurnBasedGame<S, M>, s: S, player: string, move: unknown) => {
  const check = game.checkMove(s, move, player);
  return check.ok ? null : check.error;
};

it('takes more than half of the players to agree', () => {
  expect([drawVerdict(1, 0, 2), drawVerdict(2, 0, 2), drawVerdict(1, 1, 2)]).toEqual([null, true, false]);
  expect([drawVerdict(2, 0, 3), drawVerdict(1, 1, 3), drawVerdict(1, 2, 3)]).toEqual([true, null, false]);
  expect([drawVerdict(2, 1, 4), drawVerdict(3, 1, 4), drawVerdict(2, 2, 4)]).toEqual([null, true, false]);
});

describe.each([
  ['goose', goose as TurnBasedGame<any, any>],
  ['ludo', ludo as TurnBasedGame<any, any>],
])('%s', (_, game) => {
  it('ends when one of two players resigns', () => {
    const s = game.setup(ids(2));
    expect(game.earlyEnd!.resignEnds(s)).toBe(true);
    expect(game.result(play(game, s, 'p0', { end: 'resign' }))).toEqual({ winners: ['p1'] });
  });

  it('goes on without who resigns, skipping their turns', () => {
    const start = game.setup(ids(3));
    expect(game.earlyEnd!.resignEnds(start)).toBe(false);
    const s = play(game, start, 'p0', { end: 'resign' });
    expect([game.result(s), game.currentPlayer(s), game.isOut!(s, 'p0')]).toEqual([null, 'p1', true]);
    expect(error(game, s, 'p0', { end: 'offer' })).toBe("You're out of the game");
    // Out of turn too: the turn stays where it is.
    const last = play(game, s, 'p2', { end: 'resign' });
    expect(game.result(last)).toEqual({ winners: ['p1'] });
  });

  it('never gives the turn to who resigned', () => {
    let s = play(game, game.setup(ids(3)), 'p1', { end: 'resign' });
    for (let i = 0; i < 300 && !game.result(s); i++) {
      const player = game.currentPlayer(s)!;
      expect(player).not.toBe('p1');
      const roll = error(game, s, player, { type: 'roll' }) === null;
      const token = [0, 1, 2, 3].find((t) => error(game, s, player, { type: 'move', token: t }) === null);
      s = play(game, s, player, roll ? { type: 'roll' } : { type: 'move', token });
    }
  });

  it('draws when most players still in agree, but who resigned has lost', () => {
    let s = play(game, game.setup(ids(4)), 'p3', { end: 'resign' });
    s = play(game, s, 'p1', { end: 'offer' });
    s = play(game, s, 'p0', { end: 'decline' });
    expect(game.result(s)).toBeNull();
    s = play(game, s, 'p2', { end: 'accept' });
    const result = game.result(s)!;
    expect(ids(4).map((id) => outcomeFor(result, id))).toEqual(['draw', 'draw', 'draw', 'loss']);
    expect(game.currentPlayer(s)).toBeNull();
    expect(error(game, s, 'p0', { end: 'resign' })).toBe('The game is over');
  });

  it('closes an offer refused or left unanswered, and makes the next one wait', () => {
    const offered = play(game, game.setup(ids(2)), 'p0', { end: 'offer' });
    expect(error(game, offered, 'p1', { end: 'offer' })).toBe('A draw has already been offered');
    expect(error(game, offered, 'p0', { end: 'accept' })).toBe('No draw offer');
    expect(game.expire!(offered, game.deadline!(offered)! - 1).vote).not.toBeNull();
    expect(game.expire!(offered, game.deadline!(offered)!).vote).toBeNull();
    const refused = play(game, offered, 'p1', { end: 'decline' });
    expect([refused.vote, game.deadline!(refused), refused.drawWait.p0]).toEqual([null, null, DRAW_OFFER_GAP]);
    expect(error(game, refused, 'p0', { end: 'offer' })).toBe('You offered a draw recently: play a few more moves');
    expect(play(game, refused, 'p0', { type: 'roll' }).drawWait.p0).toBe(DRAW_OFFER_GAP - 1);
  });

  it('keeps the offer open while the others play, and drops it if who made it resigns', () => {
    const offered = play(game, game.setup(ids(3)), 'p1', { end: 'offer' });
    expect(play(game, offered, 'p0', { type: 'roll' }).vote?.from).toBe('p1');
    expect(play(game, offered, 'p1', { end: 'resign' }).vote).toBeNull();
  });

  it('counts only resigning as playing', () => {
    expect(['resign', 'offer', 'accept', 'decline'].map((end) => game.isStatus!({ end }))).toEqual([
      false,
      true,
      true,
      true,
    ]);
  });
});

it('takes the tokens of who resigned off the board in ludo', () => {
  const start = {
    ...ludo.setup(ids(3)),
    tokens: [
      [5, 56, -1, 3],
      [10, -1, -1, -1],
      [-1, -1, -1, -1],
    ],
  };
  const s = play(ludo, start, 'p0', { end: 'resign' });
  expect(s.tokens).toEqual([[5, 56, -1, 3].map(() => LUDO_BASE), start.tokens[1], start.tokens[2]]);
});

describe('games that need every player', () => {
  it('gives the win to the other couple in scopa', () => {
    const s = play(scopa, scopa.setup(ids(4)), 'p2', { end: 'resign' });
    expect(scopa.result(s)).toEqual({ winners: ['p1', 'p3'] });
    expect(scopa.currentPlayer(s)).toBeNull();
  });

  it('gives the win to the opponents in burraco, in pairs and in 3', () => {
    const resigned = (n: number, format: string, player: string) =>
      burraco.result(play(burraco, burraco.setup(ids(n), { format }), player, { end: 'resign' }));
    expect(resigned(2, '1v1', 'p0')).toEqual({ winners: ['p1'] });
    expect(resigned(3, '3', 'p1')).toEqual({ winners: ['p0', 'p2'] });
    expect(resigned(4, '2v2', 'p1')).toEqual({ winners: ['p0', 'p2'] });
  });

  it('asks only the people in burraco, not the computer', () => {
    let s: BurracoState = burraco.setup(ids(2), { format: '2v2' });
    s = play(burraco, play(burraco, s, 'p0', { end: 'offer' }), 'p1', { end: 'accept' });
    expect([s.phase, burraco.result(s), burraco.deadline!(s)]).toEqual(['over', { winners: [] }, null]);
  });

  it('shows the offer to everyone, also where the view hides the cards', () => {
    const s = play(burraco, burraco.setup(ids(2)), 'p0', { end: 'offer' });
    expect((burraco.playerView!(s, 'p1') as BurracoView).vote?.from).toBe('p0');
    const other = play(scopa, scopa.setup(ids(2)), 'p0', { end: 'offer' });
    const view = scopa.playerView!(other, 'p1') as EarlyEndState & { hands?: unknown };
    expect([view.vote?.from, view.hands]).toEqual(['p0', undefined]);
  });
});

it('resigns in checkers, also out of turn', () => {
  const s = play(checkers, checkers.setup(ids(2)), 'p1', { resign: true });
  expect([checkers.result(s), s.end, checkers.deadline!(s)]).toEqual([{ winners: ['p0'] }, 'resign', null]);
});
