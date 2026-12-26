import { describe, expect, it } from 'vitest';
import {
  rps,
  rpsAllowed,
  rpsCompare,
  rpsCpuMove,
  rpsView,
  RPS_CLASSIC,
  RPS_EXTENDED,
  RPS_OPTIONS,
  RPS_TIMER_SECONDS,
  type RpsSign,
  type RpsState,
} from './rps';

const play = (s: RpsState, a: RpsSign, b: RpsSign) =>
  [['a', a] as const, ['b', b] as const].reduce((st, [player, sign]) => {
    const check = rps.checkMove(st, { sign }, player);
    if (!check.ok) throw new Error(check.error);
    return rps.applyMove(st, check.move, player);
  }, s);

const setup = (options = {}) => rps.setup(['a', 'b'], options);

describe('signs', () => {
  it('every sign beats exactly half of the others', () => {
    for (const signs of [RPS_CLASSIC, RPS_EXTENDED]) {
      for (const x of signs) {
        const beaten = signs.filter((y) => rpsCompare(x, y) === 1);
        expect(beaten).toHaveLength((signs.length - 1) / 2);
        for (const y of signs) expect(rpsCompare(x, y)).toBe(-rpsCompare(y, x) || 0);
      }
    }
  });

  it('follows the classic and the Lizard & Spock rules', () => {
    expect(rpsCompare('rock', 'scissors')).toBe(1);
    expect(rpsCompare('paper', 'rock')).toBe(1);
    expect(rpsCompare('scissors', 'paper')).toBe(1);
    expect(rpsCompare('lizard', 'spock')).toBe(1);
    expect(rpsCompare('spock', 'rock')).toBe(1);
    expect(rpsCompare('rock', 'rock')).toBe(0);
  });
});

describe('rounds', () => {
  it('keeps the choice secret until both have chosen', () => {
    const s = rps.applyMove(setup(), { sign: 'rock' }, 'a');
    const theirs = rpsView(s, 'b');
    expect(theirs.ready).toEqual([true, false]);
    expect(theirs.mine).toBeNull();
    expect(JSON.stringify({ ...theirs, signs: [], allowed: [] })).not.toContain('rock');
    expect(rpsView(s, 'a').mine).toBe('rock');
    expect(rps.checkMove(s, { sign: 'paper' }, 'a').ok).toBe(false);
  });

  it('a draw is replayed and does not count', () => {
    const s = play(setup(), 'rock', 'rock');
    expect(s.wins).toEqual([0, 0]);
    expect(s.history).toEqual([{ signs: ['rock', 'rock'], winner: null }]);
    expect(s.picks).toEqual([null, null]);
  });

  it.each([
    ['3', 2],
    ['5', 3],
    ['7', 4],
  ])('best of %s: first to %i rounds wins', (length, needed) => {
    let s = setup({ length });
    for (let i = 0; i < needed - 1; i++) s = play(play(s, 'rock', 'scissors'), 'scissors', 'rock');
    expect(rps.result(s)).toBeNull();
    s = play(s, 'paper', 'rock');
    expect(rps.result(s)).toEqual({ winners: ['a'] });
    expect(rps.checkMove(s, { sign: 'rock' }, 'a').ok).toBe(false);
  });

  it('rejects unknown signs, and Lizard & Spock without the option', () => {
    expect(rps.checkMove(setup(), { sign: 'lizard' }, 'a').ok).toBe(false);
    expect(rps.checkMove(setup(), { sign: 'bomb' }, 'a').ok).toBe(false);
    expect(rps.checkMove(setup(), { sign: 'rock' }, 'c').ok).toBe(false);
    expect(rps.checkMove(setup({ lizardSpock: true }), { sign: 'spock' }, 'a').ok).toBe(true);
  });
});

describe('extra modes', () => {
  it('consecutive wins: a lost round resets the series, a draw does not', () => {
    let s = setup({ streak: true, streakLength: '2' });
    s = play(s, 'rock', 'scissors');
    s = play(s, 'rock', 'paper');
    expect(s.series).toEqual([0, 1]);
    s = play(s, 'rock', 'scissors');
    s = play(s, 'rock', 'rock');
    expect(s.series).toEqual([1, 0]);
    expect(rps.result(s)).toBeNull();
    s = play(s, 'paper', 'rock');
    expect(rps.result(s)).toEqual({ winners: ['a'] });
    expect(s.wins).toEqual([3, 1]);
  });

  it('no repeat: the sign just played is not allowed in the next round', () => {
    let s = setup({ noRepeat: true });
    s = play(s, 'rock', 'rock');
    expect(rpsAllowed(s, 0)).toEqual(['paper', 'scissors']);
    expect(rpsView(s, 'b').allowed).toEqual(['paper', 'scissors']);
    expect(rps.checkMove(s, { sign: 'rock' }, 'a').ok).toBe(false);
    s = play(s, 'paper', 'scissors');
    expect(rps.checkMove(s, { sign: 'rock' }, 'a').ok).toBe(true);
  });

  it('the computer only plays allowed signs', () => {
    let s = setup({ noRepeat: true, lizardSpock: true });
    s = play(s, 'spock', 'lizard');
    for (let i = 0; i < 50; i++) expect(rpsCpuMove(s, 0)).not.toBe('spock');
  });
});

describe('timer', () => {
  it('matches the label of the option', () => {
    const label = RPS_OPTIONS.find((o) => o.id === 'timer')!.choices!.find((c) => c.value === 'timed')!.label;
    expect(label).toContain(`${RPS_TIMER_SECONDS} seconds`);
  });

  it('has no deadline without the option', () => {
    expect(rps.deadline!(setup())).toBeNull();
  });

  it('picks a random allowed sign for whoever is late', () => {
    let s = setup({ timer: 'timed', noRepeat: true });
    s = play(s, 'rock', 'paper');
    s = rps.applyMove(s, { sign: 'scissors' }, 'b');
    const at = rps.deadline!(s)!;
    expect(rps.expire!(s, at - 1)).toBe(s);
    const next = rps.expire!(s, at);
    expect(next.history).toHaveLength(2);
    expect(next.history[1].signs[1]).toBe('scissors');
    expect(next.history[1].signs[0]).not.toBe('rock');
  });
});

describe('played to the end', () => {
  it.each([{}, { lizardSpock: true, noRepeat: true }, { streak: true, streakLength: '3', length: '7' }])(
    'with %j',
    (options) => {
      for (let game = 0; game < 20; game++) {
        let s = setup(options);
        for (let round = 0; !rps.result(s); round++) {
          if (round > 2000) throw new Error('the game did not end');
          s = play(s, rpsCpuMove(s, 0), rpsCpuMove(s, 1));
        }
        const target = s.streak ? s.series : s.wins;
        expect(Math.max(...target)).toBe(s.target);
      }
    },
  );
});
