import { describe, expect, it } from 'vitest';
import {
  BOARD_RENT_BID_MS,
  BOARD_RENT_DRAW_GAP,
  BOARD_RENT_GROUPS,
  BOARD_RENT_JAIL,
  BOARD_RENT_MAX_COUNTERS,
  BOARD_RENT_OPTIONS,
  BOARD_RENT_PICK_MS,
  boardrent,
  boardRentDue,
  boardRentRedeemCost,
  boardRentRoll,
  boardRentView,
  type BoardRentGoods,
  type BoardRentMove,
  type BoardRentState,
} from './boardrent';
import { BOARD_RENT_CARDS, BOARD_RENT_SQUARES, type BoardRentDeck, type BoardRentEffect } from './boardrent-board';
import { BOARD_RENT_THEMES } from './boardrent-themes';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

/** A new game where p0 starts, then p1 and so on, once pawns and colours are chosen. */
function start(n = 2, options = {}): BoardRentState {
  const s = boardrent.setup(ids(n), options);
  return {
    ...s,
    players: ids(n),
    phase: 'roll',
    ready: undefined,
    deadline: s.timer ? Date.now() + s.timer * 1000 : null,
  };
}

it('draws the order of play', () => {
  const orders = Array.from({ length: 200 }, () => boardrent.setup(ids(3)).players);
  expect(new Set(orders.map(String)).size).toBe(6);
});

/** The state with some fields changed. */
const having = (s: BoardRentState, change: (s: BoardRentState) => void) => {
  const next: BoardRentState = JSON.parse(JSON.stringify(s));
  change(next);
  return next;
};

const own = (s: BoardRentState, player: number, ...squares: number[]) => {
  for (const i of squares) s.owner[i] = player;
};

const error = (s: BoardRentState, player: number, move: unknown) => {
  const check = boardrent.checkMove(s, move, `p${player}`);
  return check.ok ? null : check.error;
};

function play(s: BoardRentState, player: number, move: BoardRentMove) {
  const check = boardrent.checkMove(s, move, `p${player}`);
  if (!check.ok) throw new Error(check.error);
  return boardrent.applyMove(s, check.move, `p${player}`);
}

const goods = (g: Partial<BoardRentGoods>): BoardRentGoods => ({ cash: 0, properties: [], freeCards: 0, ...g });

/** Puts the first card with this effect on top of its deck. */
function onTop(s: BoardRentState, deck: BoardRentDeck, kind: BoardRentEffect['kind']) {
  const card = BOARD_RENT_CARDS[deck].findIndex((c) => c.effect.kind === kind);
  s.decks[deck] = [card, ...s.decks[deck].filter((c) => c !== card)];
  return BOARD_RENT_CARDS[deck][card].effect;
}

describe('the board', () => {
  it('has 40 squares of the right kinds', () => {
    const count = (kind: string) => BOARD_RENT_SQUARES.filter((sq) => sq.kind === kind).length;
    expect(BOARD_RENT_SQUARES).toHaveLength(40);
    expect([count('street'), count('station'), count('utility'), count('tax'), count('card')]).toEqual([
      22, 4, 2, 2, 6,
    ]);
    expect(Object.values(BOARD_RENT_GROUPS).map((g) => g.length)).toEqual([2, 3, 3, 3, 3, 3, 3, 2]);
    expect([0, 10, 20, 30].map((i) => BOARD_RENT_SQUARES[i].kind)).toEqual(['start', 'jail', 'parking', 'goToJail']);
  });

  it('has a different name for every street', () => {
    const names = BOARD_RENT_SQUARES.filter((sq) => sq.kind === 'street').map((sq) => sq.name);
    expect(new Set(names).size).toBe(22);
  });
});

describe('moving', () => {
  it('collects the salary passing over the start', () => {
    const s = boardRentRoll(
      having(start(), (x) => (x.pos[0] = 35)),
      [4, 6],
    );
    expect(s.pos[0]).toBe(5);
    expect(s.cash[0]).toBe(1700);
  });

  it('rolls again after a double, and goes to prison at the third', () => {
    let s = boardRentRoll(
      having(start(), (x) => own(x, 0, 6, 12)),
      [3, 3],
    );
    expect([s.phase, s.turn]).toEqual(['roll', 0]);
    s = boardRentRoll(s, [3, 3]);
    expect([s.phase, s.turn]).toEqual(['roll', 0]);
    s = boardRentRoll(s, [2, 2]);
    expect([s.pos[0], s.jail[0], s.phase]).toEqual([BOARD_RENT_JAIL, 1, 'end']);
  });

  it('goes to prison from its square, without the salary', () => {
    const s = boardRentRoll(
      having(start(), (x) => (x.pos[0] = 27)),
      [1, 2],
    );
    expect([s.pos[0], s.jail[0], s.cash[0]]).toEqual([BOARD_RENT_JAIL, 1, 1500]);
  });

  it('pays the taxes', () => {
    expect(boardRentRoll(start(), [1, 3]).cash[0]).toBe(1300);
  });
});

describe('the prison', () => {
  const jailed = (tries = 1) =>
    having(start(), (x) => {
      x.pos[0] = BOARD_RENT_JAIL;
      x.jail[0] = tries;
    });

  it('opens with a double, which gives no other roll', () => {
    const s = boardRentRoll(jailed(), [5, 5]);
    expect([s.pos[0], s.jail[0], s.phase, s.again]).toEqual([20, 0, 'end', false]);
    expect(s.cash[0]).toBe(1500);
  });

  it('keeps who fails, until the third try makes them pay and move', () => {
    let s = boardRentRoll(jailed(), [1, 2]);
    expect([s.pos[0], s.jail[0], s.phase]).toEqual([BOARD_RENT_JAIL, 2, 'end']);
    s = boardRentRoll(jailed(3), [4, 6]);
    expect([s.pos[0], s.jail[0], s.cash[0]]).toEqual([20, 0, 1450]);
  });

  it('takes the fee of the last try before the pawn moves', () => {
    // The tax of the square it stops on comes after the walk.
    const s = boardRentRoll(
      having(jailed(3), (x) => (x.pos[0] = 35)),
      [1, 2],
    );
    expect(s.move!.cash).toEqual([1450, 1500]);
    expect(s.cash[0]).toBe(1450 - 100);
  });

  it('waits for the fee of the last try to be raised before moving', () => {
    let s = boardRentRoll(
      having(jailed(3), (x) => {
        x.cash[0] = 10;
        own(x, 0, 39);
      }),
      [4, 6],
    );
    expect([s.phase, s.pos[0]]).toEqual(['debt', BOARD_RENT_JAIL]);
    s = play(s, 0, { type: 'mortgage', at: 39 });
    expect([s.phase, s.pos[0], s.cash[0]]).toEqual(['end', 20, 160]);
    expect(s.move!.cash[0]).toBe(160);
  });

  it('can be left with the fee or a card, then the dice are rolled', () => {
    let s = play(jailed(), 0, { type: 'payJail' });
    expect([s.jail[0], s.cash[0], s.phase]).toEqual([0, 1450, 'roll']);
    expect(error(jailed(), 0, { type: 'useCard' })).not.toBeNull();
    const withCard = having(jailed(), (x) => {
      x.decks.chance = x.decks.chance.filter((c) => BOARD_RENT_CARDS.chance[c].effect.kind !== 'free');
      x.freeCards[0] = ['chance'];
    });
    s = play(withCard, 0, { type: 'useCard' });
    expect([s.jail[0], s.cash[0], s.freeCards[0].length]).toEqual([0, 1500, 0]);
    expect(s.decks.chance).toHaveLength(BOARD_RENT_CARDS.chance.length); // back in its deck
  });
});

describe('buying and auctions', () => {
  const landed = (n = 3) => boardRentRoll(start(n), [1, 2]);

  it('buys at the listed price', () => {
    const s = play(landed(), 0, { type: 'buy' });
    expect([s.owner[3], s.cash[0], s.phase]).toEqual([0, 1440, 'end']);
  });

  it('refuses a purchase without the money', () => {
    const s = having(landed(), (x) => (x.cash[0] = 59));
    expect(error(s, 0, { type: 'buy' })).toBe("You don't have enough money");
    expect(error(s, 0, { type: 'auction' })).toBeNull();
  });

  it('sells to the highest bidder once the others pass', () => {
    let s = play(landed(), 0, { type: 'auction' });
    expect(boardrent.currentPlayer(s)).toBeNull();
    s = play(s, 1, { type: 'bid', amount: 10 });
    expect(error(s, 2, { type: 'bid', amount: 15 })).toBe('Bid too low');
    expect(error(s, 1, { type: 'bid', amount: 30 })).not.toBeNull(); // already the highest
    s = play(s, 0, { type: 'bid', amount: 45 });
    s = play(s, 1, { type: 'pass' });
    expect(error(s, 1, { type: 'bid', amount: 100 })).not.toBeNull(); // out
    s = play(s, 2, { type: 'pass' });
    expect([s.owner[3], s.cash[0], s.phase, s.turn]).toEqual([0, 1455, 'end', 0]);
  });

  it('closes when the time to outbid runs out, again from every bid', () => {
    let s = play(landed(), 0, { type: 'auction' });
    s = having(play(s, 2, { type: 'bid', amount: 20 }), (x) => (x.deadline = 1000));
    expect(boardrent.expire!(s, 999)).toBe(s);
    const sold = boardrent.expire!(s, 1000);
    expect([sold.owner[3], sold.cash[2]]).toEqual([2, 1480]);
    const raised = play(s, 1, { type: 'bid', amount: 30 });
    expect(raised.deadline! - Date.now()).toBeGreaterThan(BOARD_RENT_BID_MS - 1000);
  });

  it('leaves the property to the bank when nobody bids', () => {
    let s = play(landed(), 0, { type: 'auction' });
    for (const p of [0, 1, 2]) s = play(s, p, { type: 'pass' });
    expect([s.owner[3], s.phase]).toEqual([null, 'end']);
  });
});

describe('rent', () => {
  it('is paid only by who stops on the square', () => {
    const s = having(start(), (x) => own(x, 1, 3, 6));
    expect(boardRentRoll(s, [4, 6]).cash).toEqual([1500, 1500]); // passes over both
    expect(boardRentRoll(s, [1, 2]).cash).toEqual([1496, 1504]);
  });

  it('is not paid while the owner is in prison', () => {
    const s = having(start(), (x) => {
      own(x, 1, 3);
      x.jail[1] = 1;
    });
    const after = boardRentRoll(s, [1, 2]);
    expect([boardRentDue(s, 3), after.cash, after.phase]).toEqual([0, [1500, 1500], 'end']);
    expect(after.log.at(-1)!.event).toEqual({ kind: 'spared', player: 0, to: 1, at: 3 });
  });

  it('is not paid on a mortgaged property', () => {
    const s = having(start(), (x) => {
      own(x, 1, 3);
      x.mortgaged[3] = true;
    });
    const after = boardRentRoll(s, [1, 2]);
    expect([after.cash, after.phase]).toEqual([[1500, 1500], 'end']);
  });

  it('doubles with the whole group and grows with the buildings', () => {
    const s = having(start(), (x) => own(x, 1, 37, 39));
    expect(boardRentDue(s, 39)).toBe(100);
    expect(
      [1, 2, 3, 4, 5].map((l) =>
        boardRentDue(
          having(s, (x) => (x.level[39] = l)),
          39,
        ),
      ),
    ).toEqual([200, 600, 1400, 1700, 2000]);
  });

  it('grows with the stations, and follows the dice for the utilities', () => {
    const s = having(start(), (x) => (x.dice = [3, 4]));
    const stations = [5, 15, 25, 35];
    expect(
      stations.map((_, i) =>
        boardRentDue(
          having(s, (x) => own(x, 1, ...stations.slice(0, i + 1))),
          5,
        ),
      ),
    ).toEqual([25, 50, 100, 200]);
    expect(
      boardRentDue(
        having(s, (x) => own(x, 1, 12)),
        12,
      ),
    ).toBe(28);
    expect(
      boardRentDue(
        having(s, (x) => own(x, 1, 12, 28)),
        12,
      ),
    ).toBe(70);
  });
});

describe('building and mortgages', () => {
  const pinks = having(start(), (x) => own(x, 0, 11, 13, 14));

  it('needs the whole group, with no mortgages', () => {
    expect(
      error(
        having(pinks, (x) => (x.owner[14] = 1)),
        0,
        { type: 'build', at: 11 },
      ),
    ).toBe('You need the whole group');
    expect(
      error(
        having(pinks, (x) => (x.mortgaged[14] = true)),
        0,
        { type: 'build', at: 11 },
      ),
    ).not.toBeNull();
    expect(
      error(
        having(pinks, (x) => own(x, 0, 5, 15, 25, 35)),
        0,
        { type: 'build', at: 5 },
      ),
    ).not.toBeNull();
  });

  it('builds and sells evenly, at half price back', () => {
    let s = play(pinks, 0, { type: 'build', at: 11 });
    expect([s.cash[0], s.level[11]]).toEqual([1400, 1]);
    expect(error(s, 0, { type: 'build', at: 11 })).toBe('Build evenly across the group');
    s = play(s, 0, { type: 'build', at: 13 });
    s = play(s, 0, { type: 'build', at: 14 });
    s = play(s, 0, { type: 'build', at: 11 });
    expect(error(s, 0, { type: 'sell', at: 13 })).toBe('Sell evenly across the group');
    s = play(s, 0, { type: 'sell', at: 11 });
    expect([s.cash[0], s.level[11]]).toEqual([1150, 1]);
  });

  it('stops at the hotel', () => {
    const full = having(pinks, (x) => [11, 13, 14].forEach((i) => (x.level[i] = 5)));
    expect(error(full, 0, { type: 'build', at: 11 })).toBe("There's already a hotel");
  });

  it('mortgages at half price, and redeems with 10% more', () => {
    const built = having(pinks, (x) => (x.level[14] = 1));
    expect(error(built, 0, { type: 'mortgage', at: 11 })).toBe('Sell the houses of the group first');
    let s = play(pinks, 0, { type: 'mortgage', at: 11 });
    expect([s.cash[0], s.mortgaged[11]]).toEqual([1570, true]);
    expect(boardRentRedeemCost(11)).toBe(77);
    s = play(s, 0, { type: 'redeem', at: 11 });
    expect([s.cash[0], s.mortgaged[11]]).toEqual([1493, false]);
  });

  it('is only for the current player', () => {
    expect(
      error(
        having(pinks, (x) => (x.turn = 1)),
        0,
        { type: 'build', at: 11 },
      ),
    ).toBe("It's not your turn");
  });
});

describe('selling together', () => {
  const [a, b] = BOARD_RENT_GROUPS.brown;
  const built = (change: (s: BoardRentState) => void = () => {}) =>
    having(start(), (x) => {
      own(x, 0, a, b, 5);
      x.level[a] = 2;
      x.level[b] = 2;
      change(x);
    });
  const all = {
    type: 'raise',
    houses: [
      { at: a, count: 2 },
      { at: b, count: 2 },
    ],
    mortgages: [5, a, b],
  } satisfies BoardRentMove;

  it('sells the houses evenly, then mortgages', () => {
    const s = play(built(), 0, all);
    expect([s.level[a], s.level[b]]).toEqual([0, 0]);
    expect([5, a, b].every((i) => s.mortgaged[i])).toBe(true);
    // 4 houses at 25, then 100 + 30 + 30.
    expect(s.cash[0]).toBe(1500 + 100 + 160);
    expect(s.log.at(-1)!.event).toMatchObject({ kind: 'raise', player: 0, houses: 4, amount: 260 });
  });

  it('refuses what could not be done one step at a time', () => {
    const s = built();
    expect(error(s, 0, { type: 'raise', houses: [{ at: a, count: 2 }], mortgages: [] })).not.toBeNull();
    expect(error(s, 0, { type: 'raise', houses: [{ at: a, count: 1 }], mortgages: [] })).toBeNull();
    expect(error(s, 0, { type: 'raise', houses: [], mortgages: [a] })).not.toBeNull();
    expect(error(s, 0, { type: 'raise', houses: [], mortgages: [5, 5] })).not.toBeNull();
    expect(error(s, 0, { type: 'raise', houses: [], mortgages: [] })).not.toBeNull();
    expect(error(s, 1, { type: 'raise', houses: [], mortgages: [5] })).not.toBeNull();
    for (const houses of [null, [null], [{ at: a, count: -1 }], [{ at: a, count: 1e9 }], [{ at: 0, count: 1 }]])
      expect(error(s, 0, { type: 'raise', houses, mortgages: [] })).not.toBeNull();
  });

  it('raises the money to buy the property for sale', () => {
    let s = boardRentRoll(
      built((x) => (x.cash[0] = 20)),
      [2, 4],
    );
    expect([s.phase, error(s, 0, { type: 'buy' })]).toEqual(['buy', "You don't have enough money"]);
    s = play(s, 0, { type: 'raise', houses: [], mortgages: [5] });
    expect([s.phase, s.cash[0]]).toEqual(['buy', 120]);
    expect(play(s, 0, { type: 'buy' }).owner[6]).toBe(0);
  });
});

it('tells how long the game has lasted, until it ends', () => {
  const s = start();
  expect(boardRentView(s, null, s.startedAt + 5000).playedMs).toBe(5000);
  const ended = { ...s, endedAt: s.startedAt + 9000 };
  expect(boardRentView(ended, null, s.startedAt + 60_000).playedMs).toBe(9000);
  // A game saved by an older version, without its start.
  const { startedAt: _, ...old } = s;
  expect(boardRentView(old as BoardRentState, null).playedMs).toBeNull();
});

describe('debts and bankruptcy', () => {
  // p0 is about to stop on Piazza della Vittoria, with a hotel of p1.
  const doomed = (n: number, change: (s: BoardRentState) => void) =>
    having(start(n), (x) => {
      x.pos[0] = 36;
      own(x, 1, 37, 39);
      x.level[39] = 5;
      change(x);
    });

  it('lets a player raise the money, and pays as soon as there is enough', () => {
    let s = boardRentRoll(
      doomed(2, (x) => {
        x.cash[0] = 1900;
        own(x, 0, 5, 15);
      }),
      [1, 2],
    );
    expect([s.phase, boardrent.currentPlayer(s)]).toEqual(['debt', 'p0']);
    expect(error(s, 0, { type: 'end' })).not.toBeNull();
    s = play(s, 0, { type: 'mortgage', at: 5 });
    expect([s.phase, s.cash]).toEqual(['end', [0, 3500]]);
  });

  it('leaves everything to the creditor when the money is not enough', () => {
    const s = boardRentRoll(
      doomed(3, (x) => {
        x.cash[0] = 100;
        own(x, 0, 1, 3, 5);
        x.level[1] = 2;
        x.level[3] = 2;
        x.freeCards[0] = ['chest'];
      }),
      [1, 2],
    );
    expect([s.alive, s.turn, s.phase]).toEqual([[false, true, true], 1, 'roll']);
    expect([s.owner[1], s.owner[5], s.level[1]]).toEqual([1, 1, 0]);
    expect(s.cash[1]).toBe(1500 + 100 + 100); // the cash and half of the four houses
    expect(s.freeCards[1]).toEqual(['chest']);
    expect(error(s, 0, { type: 'roll' })).toBe("You're out of the game");
  });

  it('gives the properties back to the bank for a tax', () => {
    const s = boardRentRoll(
      having(start(3), (x) => {
        x.cash[0] = 20;
        own(x, 0, 1);
        x.mortgaged[1] = true;
      }),
      [1, 3],
    );
    expect([s.alive[0], s.owner[1], s.mortgaged[1]]).toEqual([false, null, false]);
  });

  it('ends with the last player left', () => {
    const s = boardRentRoll(
      doomed(2, () => {}),
      [1, 2],
    );
    expect(boardrent.result(s)).toEqual({ winners: ['p1'] });
    expect(boardrent.currentPlayer(s)).toBeNull();
    expect(boardrent.deadline!(s)).toBeNull();
  });
});

describe('cards', () => {
  // From the start, 1+1 stops on the first Probabilità and 3+4 on the first Imprevisti.
  it('keeps the free exit out of the deck until it is used', () => {
    const s = boardRentRoll(
      having(start(), (x) => void onTop(x, 'chance', 'free')),
      [3, 4],
    );
    expect(s.freeCards[0]).toEqual(['chance']);
    expect(s.decks.chance).toHaveLength(BOARD_RENT_CARDS.chance.length - 1);
  });

  it('collects from every player, who may have to raise the money', () => {
    let s = boardRentRoll(
      having(start(4), (x) => {
        onTop(x, 'chest', 'collect');
        x.cash = [1500, 1500, 5, 5];
        own(x, 2, 5);
      }),
      [1, 1],
    );
    // p1 pays, p2 has to mortgage, p3 is out.
    expect([s.alive[3], s.phase, boardrent.currentPlayer(s)]).toEqual([false, 'debt', 'p2']);
    s = play(s, 2, { type: 'mortgage', at: 5 });
    expect(s.cash).toEqual([1525, 1490, 95, 0]);
    expect([s.phase, s.turn]).toEqual(['roll', 0]); // it was a double
  });

  it('charges the repairs for houses and hotels', () => {
    const s = boardRentRoll(
      having(start(), (x) => {
        onTop(x, 'chance', 'repairs');
        own(x, 0, 37, 39);
        x.level[37] = 4;
        x.level[39] = 5;
      }),
      [3, 4],
    );
    expect(s.cash[0]).toBe(1500 - 4 * 25 - 100);
  });

  it('applies the square a card sends to', () => {
    const back = boardRentRoll(
      having(start(), (x) => void onTop(x, 'chance', 'back')),
      [3, 4],
    );
    expect([back.pos[0], back.cash[0]]).toEqual([4, 1300]); // the tax
    const station = boardRentRoll(
      having(start(), (x) => {
        onTop(x, 'chance', 'nextStation');
        own(x, 1, 15);
      }),
      [3, 4],
    );
    expect([station.pos[0], station.cash[0]]).toEqual([15, 1450]);
  });
});

describe('trades', () => {
  const table = having(start(3), (x) => {
    own(x, 0, 1, 5);
    own(x, 1, 3);
    x.freeCards[0] = ['chance'];
  });
  const offer: BoardRentMove = {
    type: 'trade',
    to: 1,
    give: goods({ properties: [5], cash: 50, freeCards: 1 }),
    get: goods({ properties: [3] }),
  };

  it('swaps money, properties and cards when accepted', () => {
    let s = play(table, 0, offer);
    expect(boardrent.currentPlayer(s)).toBe('p1');
    expect(error(s, 0, { type: 'roll' })).not.toBeNull();
    expect(error(s, 2, { type: 'answer', id: 1, accept: true })).not.toBeNull();
    s = play(s, 1, { type: 'answer', id: 1, accept: true });
    expect([s.owner[3], s.owner[5], s.cash.slice(0, 2)]).toEqual([0, 1, [1450, 1550]]);
    expect(s.freeCards).toEqual([[], ['chance'], []]);
    expect([s.trade, boardrent.currentPlayer(s)]).toEqual([null, 'p0']);
  });

  it('changes nothing when refused, taken back or left unanswered', () => {
    const s = play(table, 0, offer);
    for (const after of [
      play(s, 1, { type: 'answer', id: 1, accept: false }),
      play(s, 0, { type: 'cancelTrade' }),
      boardrent.expire!(s, s.deadline!),
    ]) {
      expect([after.trade, after.owner, after.cash]).toEqual([null, table.owner, table.cash]);
    }
  });

  it('refuses what a player does not have, gifts and built groups', () => {
    const t = (change: object) => error(table, 0, { ...offer, ...change });
    expect(t({ give: goods({ properties: [3] }) })).not.toBeNull();
    expect(t({ give: goods({ cash: 2000 }) })).not.toBeNull();
    expect(t({ give: goods({ cash: -5 }) })).not.toBeNull();
    expect(t({ give: goods({ properties: [5, 5] }) })).not.toBeNull();
    expect(t({ give: goods({}) })).toBe('Each side must give something');
    expect(t({ to: 0 })).not.toBeNull();
    expect(t({ to: 7 })).not.toBeNull();
    const built = having(table, (x) => {
      own(x, 1, 1, 3);
      x.level[1] = 1;
    });
    expect(error(built, 0, offer)).toBe('Sell the houses of the group first');
  });

  it('can be answered with another offer, up to a limit', () => {
    const give = goods({ properties: [3] });
    const get = goods({ properties: [5], cash: 200 });
    let s = play(table, 0, offer);
    expect(error(s, 0, { type: 'counter', id: 1, give, get })).not.toBeNull();
    expect(error(s, 1, { type: 'counter', id: 1, give, get: goods({ cash: 9000 }) })).not.toBeNull();
    s = play(s, 1, { type: 'counter', id: 1, give, get });
    expect(s.trade).toMatchObject({ from: 1, to: 0, counters: 1 });
    const done = play(s, 0, { type: 'answer', id: 2, accept: true });
    expect([done.owner[3], done.owner[5], done.cash.slice(0, 2), done.turn]).toEqual([0, 1, [1300, 1700], 0]);
    for (let i = 1; i < BOARD_RENT_MAX_COUNTERS; i++)
      s = play(s, i % 2 ? 0 : 1, {
        type: 'counter',
        id: s.trade!.id,
        give: i % 2 ? get : give,
        get: i % 2 ? give : get,
      });
    expect(error(s, s.trade!.to, { type: 'counter', id: s.trade!.id, give, get })).toContain('counter-offers');
  });

  it('takes an answer only for the offer it was given to', () => {
    const seen = play(table, 0, offer).trade!;
    const s = play(play(play(table, 0, offer), 0, { type: 'cancelTrade' }), 0, { ...offer, give: goods({ cash: 1 }) });
    const gone = 'The offer is no longer there';
    expect(error(s, 1, { type: 'answer', id: seen.id, accept: true })).toBe(gone);
    expect(error(s, 1, { type: 'answer', accept: true })).toBe(gone);
    expect(error(s, 1, { type: 'counter', id: seen.id, give: seen.get, get: seen.give })).toBe(gone);
    expect(error(s, 1, { type: 'answer', id: s.trade!.id, accept: true })).toBeNull();
  });

  it('has a limit for each turn', () => {
    let s = table;
    for (let i = 1; i <= 3; i++) s = play(play(s, 0, offer), 1, { type: 'answer', id: i, accept: false });
    expect(error(s, 0, offer)).not.toBeNull();
  });

  it("holds the current player's time", () => {
    const timed = having(table, (x) => (x.deadline = Date.now() + 20_000));
    const s = play(play(timed, 0, offer), 1, { type: 'answer', id: 1, accept: false });
    expect(Math.abs(s.deadline! - Date.now() - 20_000)).toBeLessThan(1000);
  });
});

describe('time limits', () => {
  const late = (s: BoardRentState) => boardrent.expire!(s, s.deadline!);

  it('has none by default', () => {
    expect(boardrent.deadline!(start())).toBeNull();
  });

  it('moves on for who does nothing', () => {
    const s = start(2, { timer: '60' });
    expect(late(s).rolls).toBe(1);
    expect(late(boardRentRoll(s, [1, 2])).phase).toBe('auction');
    expect(late(boardRentRoll(s, [4, 6])).turn).toBe(1);
  });

  it('raises the money of a debt', () => {
    const s = boardRentRoll(
      having(start(2, { timer: '60' }), (x) => {
        x.cash[0] = 0;
        own(x, 0, 1, 3, 39);
        x.level[1] = 1;
        x.level[3] = 1;
      }),
      [1, 3],
    );
    expect(s.phase).toBe('debt');
    const after = late(s);
    expect([after.phase, after.alive[0]]).toEqual(['end', true]);
    expect(after.mortgaged[39]).toBe(true);
  });
});

it('shows everything but the order of the cards', () => {
  const view = boardRentView(start(), 'p1');
  expect(view.me).toBe(1);
  expect(view).not.toHaveProperty('decks');
  expect(boardRentView(start(), null).me).toBe(-1);
});

it('refuses nonsense from outside', () => {
  const s = start();
  for (const move of [null, 'roll', {}, { type: 'build' }, { type: 'mortgage', at: 0 }, { type: 'bid', amount: 10 }])
    expect(error(s, 0, move)).not.toBeNull();
  expect(error(s, 1, { type: 'roll' })).toBe("It's not your turn");
  expect(boardrent.checkMove(s, { type: 'roll' }, 'nobody').ok).toBe(false);
});

describe('bankruptcy options and absent players', () => {
  /** p0 stops on a hotel of p1 and can't pay. */
  const ruin = (options = {}) =>
    boardRentRoll(
      having(start(3, options), (x) => {
        x.cash[0] = 100;
        x.freeCards[0] = ['chest'];
        x.decks.chest = x.decks.chest.filter((c) => BOARD_RENT_CARDS.chest[c].effect.kind !== 'free');
        own(x, 0, 5);
        own(x, 1, 1, 3);
        x.level[3] = 5;
      }),
      [1, 2],
    );

  it('leaves everything to the creditor', () => {
    const s = ruin();
    expect(s.alive).toEqual([false, true, true]);
    expect([s.cash[1], s.owner[5], s.freeCards[1].length]).toEqual([1600, 1, 1]);
  });

  it('gives everything back to the bank, if chosen', () => {
    const s = ruin({ bankruptcy: 'bank' });
    expect(s.alive).toEqual([false, true, true]);
    expect([s.cash[0], s.cash[1], s.owner[5], s.freeCards[1].length]).toEqual([0, 1500, null, 0]);
    expect(s.decks.chest).toHaveLength(BOARD_RENT_CARDS.chest.length);
  });

  /** Lets the time run out until the turn passes to somebody else. */
  const skipTurn = (s: BoardRentState) => {
    const { turn } = s;
    while (s.turn === turn && s.phase !== 'over') s = boardrent.expire!(s, s.deadline!);
    return s;
  };

  it('is the end of who lets two turns in a row pass', () => {
    let s = skipTurn(start(2, { timer: '30' }));
    expect(s.skipped[0]).toBe(1);
    expect(s.alive[0]).toBe(true);
    s = skipTurn(having(s, (x) => (x.turn = 0)));
    expect(s.alive[0]).toBe(false);
    expect(s.winner).toBe(1);
  });

  it('forgets a skipped turn after a move', () => {
    const s = having(skipTurn(start(2, { timer: '30' })), (x) => {
      x.turn = 0;
      x.phase = 'end';
    });
    expect(play(s, 0, { type: 'end' }).skipped[0]).toBe(0);
  });
});

describe('cards that move money between players', () => {
  it('doubles the rent of the next station', () => {
    const s = boardRentRoll(
      having(start(), (x) => {
        x.pos[0] = 4;
        own(x, 1, 15);
        onTop(x, 'chance', 'nextStation');
      }),
      [1, 2],
    );
    expect([s.pos[0], s.cash[0], s.cash[1]]).toEqual([15, 1450, 1550]);
  });

  it('pays every player, one debt at a time', () => {
    const s = boardRentRoll(
      having(start(4), (x) => {
        x.pos[0] = 4;
        x.cash[0] = 70;
        own(x, 0, 5, 15);
        onTop(x, 'chance', 'treat');
      }),
      [1, 2],
    );
    expect(s.cash).toEqual([20, 1550, 1500, 1500]);
    expect(s.phase).toBe('debt');
    // One mortgage pays both.
    const paid = play(s, 0, { type: 'mortgage', at: 5 });
    expect(paid.cash).toEqual([20, 1550, 1550, 1550]);
    expect([paid.phase, paid.debts]).toEqual(['end', []]);
  });

  it('is bankruptcy when the money is not enough for everybody', () => {
    const s = boardRentRoll(
      having(start(4), (x) => {
        x.pos[0] = 4;
        x.cash[0] = 70;
        onTop(x, 'chance', 'treat');
      }),
      [1, 2],
    );
    expect(s.cash).toEqual([0, 1550, 1520, 1500]);
    expect(s.alive).toEqual([false, true, true, true]);
    expect(s.turn).toBe(1);
  });
});

it('builds only where the player has just stopped, if chosen', () => {
  const s = having(start(2, { building: 'landing' }), (x) => own(x, 0, 1, 3));
  expect(error(s, 0, { type: 'build', at: 3 })).toContain('stopped');
  let after = boardRentRoll(s, [1, 2]);
  expect(error(after, 0, { type: 'build', at: 1 })).toContain('stopped');
  // No need to build evenly: the other squares can't be chosen.
  after = play(play(after, 0, { type: 'build', at: 3 }), 0, { type: 'build', at: 3 });
  expect(after.level[3]).toBe(2);
  // Still there at the next turn, but without having stopped again.
  after = play(boardRentRoll(play(after, 0, { type: 'end' }), [4, 6]), 1, { type: 'end' });
  expect([after.turn, error(after, 0, { type: 'build', at: 3 })]).toEqual([
    0,
    'You can only build where you have just stopped',
  ]);
});

it('tells what a card gives to each player', () => {
  const s = having(start(3), (x) => {
    x.pos[0] = 5;
    onTop(x, 'chance', 'treat');
  });
  expect(boardRentRoll(s, [1, 1]).log.find((l) => l.event.kind === 'card')!.event).toMatchObject({
    gains: [-100, 50, 50],
  });
});

describe('quick game options', () => {
  const owned = (s: BoardRentState, player: number) => s.owner.filter((o) => o === player).length;

  it('deals half of the properties for free, the same number to each', () => {
    for (const [n, each] of [
      [2, 7],
      [3, 4],
      [6, 2],
    ]) {
      const s = start(n, { dealHalf: true });
      for (let p = 0; p < n; p++) expect(owned(s, p)).toBe(each);
      expect(s.cash).toEqual(Array(n).fill(1500));
      expect(s.log.map((l) => l.event.kind)).toEqual(Array(n).fill('dealt'));
    }
    expect(start(2).owner.every((o) => o === null)).toBe(true);
  });

  it('raises the rents once everyone has completed 1 lap, then 5', () => {
    let s = having(start(2, { progressive: true }), (x) => {
      own(x, 1, 3);
      x.pos[0] = 35;
    });
    expect(boardRentDue(s, 3)).toBe(4);
    s = boardRentRoll(s, [4, 4]); // p0 passes the start: p1 has not yet
    expect([s.rentTimes, s.laps]).toEqual([1, [1, 0]]);
    s = having(s, (x) => {
      x.turn = 1;
      x.again = false;
      x.phase = 'roll';
      x.pos[1] = 35;
    });
    s = boardRentRoll(s, [4, 4]);
    expect(s.rentTimes).toBe(1.5);
    expect(s.log.find((l) => l.event.kind === 'rents')!.event).toEqual({ kind: 'rents', laps: 1, times: 1.5 });
    expect(boardRentDue(s, 3)).toBe(6);
    s = having(s, (x) => {
      x.laps = [5, 4];
      x.turn = 1;
      x.phase = 'roll';
      x.pos[1] = 39;
    });
    s = boardRentRoll(s, [1, 3]); // to their own street: no card, which could send them to prison
    expect(s.rentTimes).toBe(2);
    expect(boardRentDue(s, 3)).toBe(8);
  });

  it('charges the raised rent, rounded up', () => {
    const s = having(start(2, { progressive: true }), (x) => {
      own(x, 1, 1);
      x.rentTimes = 1.5;
      x.pos[0] = 38;
    });
    // Rent of 2 → 3, after the salary.
    expect(boardRentRoll(s, [1, 2]).cash).toEqual([1697, 1503]);
  });

  it('keeps the rents as they are without the option', () => {
    const s = having(start(), (x) => (x.laps = [9, 9]));
    expect(
      boardRentRoll(
        having(s, (x) => (x.pos[0] = 35)),
        [4, 4],
      ).rentTimes,
    ).toBe(1);
  });
});

describe('pawns and colours', () => {
  const fresh = (n = 2) => ({ ...boardrent.setup(ids(n)), players: ids(n) });

  it('starts all different, and once everyone has confirmed', () => {
    let s = fresh(3);
    expect(new Set(s.looks!.map((l) => l.pawn)).size).toBe(3);
    expect(new Set(s.looks!.map((l) => l.color)).size).toBe(3);
    expect([s.phase, error(s, 0, { type: 'roll' })]).toEqual(['pick', 'Choose pawn and colour first']);
    s = play(s, 0, { type: 'look', pawn: 7, color: 3 });
    s = play(s, 0, { type: 'ready' });
    s = play(s, 1, { type: 'ready' });
    expect(s.phase).toBe('pick');
    s = play(s, 2, { type: 'ready' });
    expect([s.phase, s.looks![0]]).toEqual(['roll', { pawn: 7, color: 3 }]);
  });

  it('keeps a pawn or colour for who picked it, even before confirming', () => {
    const s = play(fresh(), 0, { type: 'look', pawn: 5, color: 6 });
    expect(error(s, 1, { type: 'look', pawn: 5, color: 8 })).toBe('Pawn already chosen by another player');
    expect(error(s, 1, { type: 'look', pawn: 8, color: 6 })).toBe('Colour already chosen by another player');
    // What was given up is free again.
    expect(error(s, 1, { type: 'look', pawn: 0, color: 0 })).toBeNull();
    expect(error(play(s, 0, { type: 'ready' }), 0, { type: 'look', pawn: 4, color: 4 })).toBe("You've already chosen");
    expect(error(s, 1, { type: 'look', pawn: 99, color: 0 })).toBe('Invalid move');
  });

  it('starts with the choices made when the time runs out', () => {
    const s = boardrent.expire!(fresh(3), Date.now() + BOARD_RENT_PICK_MS);
    expect(s.phase).toBe('roll');
    expect(new Set(s.looks!.map((l) => l.pawn)).size).toBe(3);
  });
});

describe('stopping an auction to raise', () => {
  const atAuction = () => {
    const s = having(start(3), (x) => {
      x.pos[0] = 1;
      x.phase = 'buy';
    });
    return play(s, 0, { type: 'auction' });
  };

  it('stops the time for who raises, once per bid, and starts it again', () => {
    let s = atAuction();
    const left = s.deadline!;
    s = play(s, 1, { type: 'hold' });
    expect(s.auction!.holder).toBe(1);
    expect(error(s, 2, { type: 'hold' })).toBe('Another player is already raising');
    expect(error(s, 2, { type: 'bid', amount: 20 })).toBe('Another player is already raising');
    s = play(s, 1, { type: 'release' });
    expect(s.auction!.holder).toBeNull();
    expect(s.deadline).toBeLessThanOrEqual(left + 50);
    expect(error(s, 1, { type: 'hold' })).toBe('You have already stopped the time for this bid');
    s = play(s, 2, { type: 'bid', amount: 20 });
    expect(error(s, 1, { type: 'hold' })).toBeNull();
  });

  it('lets the time go on when the pause lasts too long', () => {
    let s = play(atAuction(), 1, { type: 'hold' });
    expect(s.deadline! - Date.now()).toBeGreaterThan(BOARD_RENT_BID_MS);
    s = boardrent.expire!(s, s.deadline!);
    expect([s.phase, s.auction!.holder]).toEqual(['auction', null]);
  });
});

describe('preparing an offer', () => {
  it('is shown to the others for a trade, without counting as a move', () => {
    const s = play(start(3), 0, { type: 'writing', on: true });
    expect(s.writing).toEqual([0]);
    expect(s.acted).toBe(false);
    expect(boardRentView(s, null).writing).toEqual([0]);
    expect(play(s, 0, { type: 'writing', on: false }).writing).toEqual([]);
  });

  it('is only for who can make an offer now', () => {
    let s = play(start(3), 1, { type: 'writing', on: true });
    expect(s.writing).toEqual([]);
    s = play(s, 0, { type: 'trade', to: 1, give: goods({ cash: 10 }), get: goods({ cash: 20 }) });
    expect(play(s, 0, { type: 'writing', on: true }).writing).toEqual([]);
    expect(play(s, 1, { type: 'writing', on: true }).writing).toEqual([1]);
  });

  it('works for several players in an auction, until somebody bids', () => {
    let s = having(start(3), (x) => {
      x.pos[0] = 1;
      x.phase = 'buy';
    });
    s = play(s, 0, { type: 'auction' });
    s = play(play(s, 1, { type: 'writing', on: true }), 2, { type: 'writing', on: true });
    expect(s.writing).toEqual([1, 2]);
    expect(play(s, 1, { type: 'bid', amount: 20 }).writing).toEqual([]);
  });

  it('ends when the time runs out', () => {
    const s = play(start(3, { timer: '60' }), 0, { type: 'writing', on: true });
    expect(boardrent.expire!(s, s.deadline!).writing).toEqual([]);
  });
});

describe('draw offers', () => {
  it('ends the game with no winner once most players agree', () => {
    let s = play(start(4), 1, { type: 'offerDraw' });
    expect(boardrent.currentPlayer(s)).toBeNull();
    expect(error(s, 0, { type: 'roll' })).toBe('Answer the draw offer first');
    s = play(s, 0, { type: 'answerDraw', accept: true });
    expect(s.phase).toBe('roll');
    s = play(s, 2, { type: 'answerDraw', accept: false });
    expect(s.draw).not.toBeNull();
    s = play(s, 3, { type: 'answerDraw', accept: true });
    expect([s.phase, boardrent.result(s)]).toEqual(['over', { winners: [], losers: [] }]);
  });

  it('needs both players when two are left', () => {
    const s = play(start(2), 0, { type: 'offerDraw' });
    expect(play(s, 1, { type: 'answerDraw', accept: false }).phase).toBe('roll');
    expect(play(s, 1, { type: 'answerDraw', accept: true }).phase).toBe('over');
  });

  it('goes on when somebody refuses or doesn’t answer, and makes the next offer wait', () => {
    let s = play(play(start(3), 1, { type: 'offerDraw' }), 0, { type: 'answerDraw', accept: false });
    expect(s.draw).not.toBeNull();
    s = play(s, 2, { type: 'answerDraw', accept: false });
    expect([s.phase, s.draw]).toEqual(['roll', null]);
    expect(error(s, 1, { type: 'offerDraw' })).toBe('You offered a draw recently: wait a few turns');
    s = play(s, 2, { type: 'offerDraw' });
    s = boardrent.expire!(s, s.deadline!);
    expect([s.phase, s.draw, s.log.at(-1)!.event.kind]).toEqual(['roll', null, 'drawRefused']);
    for (let i = 0; i < BOARD_RENT_DRAW_GAP; i++) s = having(s, (x) => (x.turns = (x.turns ?? 0) + 1));
    expect(error(s, 1, { type: 'offerDraw' })).toBeNull();
  });
});

describe('lifting mortgages together', () => {
  const mortgaged = (cash: number) =>
    having(start(), (x) => {
      own(x, 0, 1, 3, 5);
      for (const i of [1, 3, 5]) x.mortgaged[i] = true;
      x.cash[0] = cash;
      x.phase = 'end';
    });

  it('pays the total at once', () => {
    const cost = boardRentRedeemCost(1) + boardRentRedeemCost(5);
    const s = play(mortgaged(1000), 0, { type: 'redeemAll', at: [1, 5] });
    expect([s.cash[0], s.mortgaged[1], s.mortgaged[3], s.mortgaged[5]]).toEqual([1000 - cost, false, true, false]);
    expect(s.log.at(-1)!.event).toEqual({ kind: 'redeemed', player: 0, at: [1, 5], amount: cost });
  });

  it('refuses it without the money for all of them', () => {
    const cost = boardRentRedeemCost(1) + boardRentRedeemCost(3);
    expect(error(mortgaged(cost - 1), 0, { type: 'redeemAll', at: [1, 3] })).toBe("You don't have enough money");
    expect(error(mortgaged(cost), 0, { type: 'redeemAll', at: [1, 3] })).toBeNull();
    expect(error(mortgaged(1000), 0, { type: 'redeemAll', at: [] })).toBe('Choose the mortgages to lift');
    expect(error(mortgaged(1000), 0, { type: 'redeemAll', at: [6] })).toBe("It's not your property");
  });
});

describe('themes', () => {
  it('names every square and card', () => {
    for (const { squares, cards } of Object.values(BOARD_RENT_THEMES)) {
      expect(squares).toHaveLength(BOARD_RENT_SQUARES.length);
      for (const deck of ['chance', 'chest'] as const) {
        expect(BOARD_RENT_CARDS[deck]).toHaveLength(16);
        expect(cards[deck]).toHaveLength(16);
      }
    }
  });

  it.each([
    {
      theme: 'sweets',
      coins: /(Chocolate )?Drops/,
      house: 'Cupcake',
      hotel: '3-tier Wedding Cake',
      start: 'Oven Opening',
    },
    { theme: 'arcade', coins: /Tokens/, house: 'Cabinet', hotel: 'Arcade', start: 'START!' },
    {
      theme: 'japan',
      coins: /yen/,
      house: 'Ramen Stall',
      hotel: 'Neon Skyscraper',
      start: 'Central Station',
    },
    {
      theme: 'forest',
      coins: /(Golden )?Acorns/,
      house: 'Mushroom Cottage',
      hotel: 'Tree House',
      start: 'Forest Spring',
    },
    {
      theme: 'italy',
      coins: /Lire/,
      house: 'Trattoria',
      hotel: 'Historic Palace',
      start: 'Piazza Grande',
    },
  ] as const)('says on each $theme card the amounts and the square of its effect', (words) => {
    const { squares, cards } = BOARD_RENT_THEMES[words.theme];
    for (const deck of ['chance', 'chest'] as const)
      BOARD_RENT_CARDS[deck].forEach(({ effect }, i) => {
        const text = cards[deck][i];
        if ('amount' in effect) {
          expect(text).toMatch(new RegExp(`\\b${Math.abs(effect.amount)} ${words.coins.source}`));
          if (effect.kind === 'cash') expect(/: pay /.test(text)).toBe(effect.amount < 0);
        }
        if (effect.kind === 'repairs') {
          expect(text).toMatch(new RegExp(`\\b${effect.house} ${words.coins.source} for each ${words.house}`));
          expect(text).toMatch(new RegExp(`\\b${effect.hotel} ${words.coins.source} for each ${words.hotel}`));
        }
        if ('to' in effect) expect(text).toContain(effect.to === 0 ? words.start : squares[effect.to]);
      });
  });

  it('is asked once', () => {
    const ids = BOARD_RENT_OPTIONS.map((option) => option.id);
    expect(ids).toEqual([...new Set(ids)]);
    expect(ids).toContain('theme');
  });

  it('is kept by the game, with its own pawns', () => {
    const sweets = boardrent.setup(ids(2), { theme: 'sweets' });
    expect(boardRentView(sweets, 'p0').theme).toBe('sweets');
    const japan = boardrent.setup(ids(2), { theme: 'japan' });
    expect(boardRentView(japan, 'p0').theme).toBe('japan');
    expect(boardrent.setup(ids(2), { theme: 'other' }).theme).toBe('classic');
    const last = { type: 'look', pawn: 9, color: 9 };
    expect(boardrent.checkMove(sweets, last, 'p0').ok).toBe(false);
    expect(boardrent.checkMove(boardrent.setup(ids(2)), last, 'p0').ok).toBe(true);
  });
});

describe('cards that send to a square', () => {
  /** p0 draws the first card with this effect, after some changes. */
  const draw = (deck: BoardRentDeck, kind: BoardRentEffect['kind'], change: (x: BoardRentState) => void = () => {}) =>
    boardRentRoll(
      having(start(), (x) => {
        onTop(x, deck, kind);
        change(x);
      }),
      deck === 'chance' ? [3, 4] : [1, 1],
    );

  it('throws the dice for the rent of the next utility: 10 times, even with one', () => {
    const s = draw('chance', 'nextUtility', (x) => own(x, 1, 12));
    const thrown = s.log.map((l) => l.event).find((e) => e.kind === 'throw')!;
    const rent = 10 * (thrown.dice[0] + thrown.dice[1]);
    expect([s.pos[0], s.cash[0], s.cash[1]]).toEqual([12, 1500 - rent, 1500 + rent]);
    expect(s.dice).toEqual([3, 4]); // those of the move
  });

  it('sells the next utility if it is free, and asks nothing if mortgaged', () => {
    expect(draw('chance', 'nextUtility').phase).toBe('buy');
    const s = draw('chance', 'nextUtility', (x) => {
      own(x, 1, 12);
      x.mortgaged[12] = true;
    });
    expect([s.cash[0], s.log.some((l) => l.event.kind === 'throw')]).toEqual([1500, false]);
  });

  it('goes back to the first street without collecting', () => {
    const s = draw('chest', 'backTo');
    expect([s.pos[0], s.cash[0], s.phase, s.laps![0]]).toEqual([1, 1500, 'buy', 0]);
  });
});

describe('resigning', () => {
  it('leaves the win to the other player', () => {
    const s = play(start(2), 1, { type: 'resign' });
    expect(boardrent.result(s)).toEqual({ winners: ['p0'] });
  });

  it('gives everything to the bank and passes the turn', () => {
    const before = having(start(3), (x) => own(x, 0, 1, 3));
    const s = play(before, 0, { type: 'resign' });
    expect([s.alive, s.turn, s.phase, boardrent.result(s)]).toEqual([[false, true, true], 1, 'roll', null]);
    expect(s.owner.every((o) => o === null)).toBe(true);
    expect(boardrent.isOut!(s, 'p0')).toBe(true);
    expect(error(s, 0, { type: 'resign' })).toBe("You're out of the game");
  });

  it('starts the auction again when the best bidder resigns', () => {
    let s = having(start(3), (x) => {
      x.phase = 'buy';
      x.pos[0] = 1;
    });
    s = play(play(s, 0, { type: 'auction' }), 1, { type: 'bid', amount: 50 });
    s = play(s, 1, { type: 'resign' });
    expect(s.auction).toMatchObject({ bid: 0, bidder: null, active: [true, false, true] });
  });

  it('goes on when the player on turn resigns during an auction', () => {
    let s = having(start(3), (x) => {
      x.phase = 'buy';
      x.pos[0] = 1;
    });
    s = play(play(s, 0, { type: 'auction' }), 0, { type: 'resign' });
    s = play(play(s, 1, { type: 'bid', amount: 50 }), 2, { type: 'pass' });
    expect([s.owner[1], s.turn, s.phase]).toEqual([1, 1, 'roll']);
  });

  it('drops the debts of who resigns', () => {
    const s = having(start(3), (x) => {
      own(x, 0, 1, 3);
      x.phase = 'debt';
      x.debts = [{ player: 0, to: 1, amount: 9999 }];
    });
    const after = play(s, 0, { type: 'resign' });
    expect([after.debts, after.turn, after.phase]).toEqual([[], 1, 'roll']);
  });

  it('closes the trade and counts the draw offer without them', () => {
    const offered = play(start(4, { timer: '60' }), 1, { type: 'offerDraw' });
    const s = play(offered, 0, { type: 'resign' });
    expect([s.turn, s.draw?.from, s.deadline]).toEqual([1, 1, offered.deadline]);
    expect(play(s, 2, { type: 'answerDraw', accept: true }).phase).toBe('over');
    expect(play(offered, 1, { type: 'resign' }).draw).toBeNull();
  });
});
