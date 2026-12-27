import { expect, test, type Browser, type Page, type WebSocketRoute } from '@playwright/test';
import type { BoardRentView, CheckersCell, CheckersView, GooseState, LudoState, RoomView } from '@veroplay/shared';
import { open } from './helpers';
import { openRoom } from './room';

// The end screen waits for the last move to be shown, and no longer than that.
// Dice are random, so the last move is written into the room the server sends.

/** Keeps the last room the server sends to `page`: `send` changes it. */
async function catchRoom(page: Page) {
  let room: RoomView | undefined;
  let socket: WebSocketRoute;
  await page.routeWebSocket(/socket\.io/, (ws) => {
    socket = ws;
    const server = ws.connectToServer();
    server.onMessage((message) => {
      const text = String(message);
      if (text.startsWith('42["room:update",')) room = JSON.parse(text.slice(2))[1];
      ws.send(message);
    });
  });
  return {
    room: () => room,
    send: (next: RoomView) => {
      room = next;
      socket.send(`42${JSON.stringify(['room:update', next])}`);
    },
  };
}

/**
 * A started online game, seen by Anna: `show` changes the state of her room, `finish` also ends the game.
 * With `watch` it's seen from the spectator screen instead.
 */
async function startOnline<S extends { players: string[] }>(browser: Browser, game: string, watch = false) {
  let caught!: Awaited<ReturnType<typeof catchRoom>>;
  const { anna, code } = await openRoom(browser, game, async (page) => {
    if (!watch) caught = await catchRoom(page);
  });
  let page = anna;
  if (watch) {
    page = await (await browser.newContext()).newPage();
    caught = await catchRoom(page);
    await open(page, `/watch/${code}`);
    await expect(page.locator('.watch-lobby')).toBeVisible();
  }
  const { room } = caught;
  await page.clock.install();
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  await expect.poll(() => room()?.status).toBe('playing');
  // The table loads apart from the page: it must be there to show the move.
  await expect(page.locator(':is(.room-game, .watch-game) .game-area')).toBeVisible();
  // From here time goes on only in `endAfter`. A longer jump would time out the connection.
  await page.clock.pauseAt(Date.now() + 5000);

  const send = (over: boolean, change: (state: S) => Partial<S>) => {
    const state = room()!.state as S;
    const result = over ? { winners: [state.players[0]] } : null;
    const status = over ? 'finished' : 'playing';
    caught.send({ ...room()!, status, result, state: { ...state, ...change(state) } });
  };
  return {
    page,
    show: (change: (state: S) => Partial<S>) => send(false, change),
    finish: (change: (state: S) => Partial<S>) => send(true, change),
  };
}

/** Lets time go by until the end screen (or `end`) shows: how long it took (ms), on the page's clock. */
async function endAfter(page: Page, max: number, end = page.locator('.end-screen')) {
  const step = 100;
  // The last move reaches the page.
  await page.waitForTimeout(300);
  for (let ms = 0; ms <= max; ms += step) {
    if (await end.isVisible()) return ms;
    await page.clock.runFor(step);
  }
  throw new Error(`No end screen after ${max} ms`);
}

/** The last roll of the Game of the Goose, square by square to the finish. */
const gooseWin =
  (from: number, dice: [number, number]) =>
  (s: GooseState): Partial<GooseState> => ({
    pos: [63, 0],
    rolls: s.rolls + 1,
    winner: 0,
    last: {
      player: 0,
      from,
      dice,
      path: Array.from({ length: 63 - from }, (_, i) => from + 1 + i),
      effects: [{ square: 63, kind: 'finish' }],
      skipped: [],
    },
  });

test('Game of the Goose online: the result follows a short last move', async ({ browser }) => {
  const { page, finish } = await startOnline<GooseState>(browser, 'goose');
  // Dice, then 2 more squares.
  finish(gooseWin(60, [1, 2]));
  const short = await endAfter(page, 5000);
  expect(short).toBeGreaterThanOrEqual(1250);
  expect(short).toBeLessThan(3000);
});

test('Game of the Goose online: the result waits for a long last move', async ({ browser }) => {
  const { page, finish } = await startOnline<GooseState>(browser, 'goose');
  // Dice, then 11 more squares: no fixed wait suits both this move and the short one.
  finish(gooseWin(51, [6, 6]));
  const ms = await endAfter(page, 8000);
  expect(ms).toBeGreaterThanOrEqual(3950);
  expect(ms).toBeLessThan(7000);
});

test('Board Rent online: the result follows the last roll', async ({ browser }) => {
  const { page, finish } = await startOnline<BoardRentView>(browser, 'boardrent');
  finish((s) => ({
    phase: 'over',
    winner: 0,
    rolls: s.rolls + 1,
    dice: [1, 2],
    pos: [0, 3],
    alive: [true, false],
    move: { player: 1, from: 0, hops: [{ to: 3, walk: true }], cash: s.cash },
  }));
  // Dice, then 3 squares.
  const ms = await endAfter(page, 7000);
  expect(ms).toBeGreaterThanOrEqual(1310);
  expect(ms).toBeLessThan(3000);
});

test('Ludo online: the result waits for the last pawn', async ({ browser }) => {
  const { page, show, finish } = await startOnline<LudoState>(browser, 'ludo');
  const pawns = (last: number) => [
    [56, 56, 56, last],
    [-1, -1, -1, -1],
  ];
  show(() => ({ tokens: pawns(50), turn: 0, dice: 6 }));
  await page.waitForTimeout(300);
  await page.clock.runFor(500);
  finish(() => ({ tokens: pawns(56), dice: null, winner: 0 }));
  await page.waitForTimeout(300);
  await expect(page.locator('.ludo-play .status')).not.toHaveClass(/done/);
  // 6 squares.
  const ms = await endAfter(page, 5000);
  expect(ms).toBeGreaterThanOrEqual(720);
  expect(ms).toBeLessThan(2500);
});

/** White captures three pieces in a row, the last ones: b1, d3, f5, h7. */
const LAST_CAPTURE = { path: [1, 19, 37, 55], captured: [10, 28, 46] };

const checkersWin = (s: CheckersView): Partial<CheckersView> => ({
  board: s.board.map((_, cell) => (cell === 55 ? 'w' : null)),
  moves: s.moves + 1,
  last: { ...LAST_CAPTURE, taken: ['b', 'b', 'b'], promoted: false },
  winners: [0],
  end: 'pieces',
});

test('Italian Checkers on the spectator screen: the result waits for the last capture', async ({ browser }) => {
  const { page, finish } = await startOnline<CheckersView>(browser, 'checkers', true);
  finish(checkersWin);
  const ms = await endAfter(page, 5000, page.locator('.watch-result'));
  expect(ms).toBeGreaterThanOrEqual(960);
  expect(ms).toBeLessThan(2500);
});

test('Italian Checkers online: the result waits for the last capture', async ({ browser }) => {
  const { page, finish } = await startOnline<CheckersView>(browser, 'checkers');
  finish(checkersWin);
  // 3 jumps.
  const ms = await endAfter(page, 5000);
  expect(ms).toBeGreaterThanOrEqual(960);
  expect(ms).toBeLessThan(2500);
});

test('Italian Checkers on the device: the result waits for the last capture', async ({ page }) => {
  await open(page, '/game/checkers/local');
  await page.getByRole('button', { name: 'Inizia' }).click();
  const cell = (name: string) =>
    page.locator('.checkers-board').getByRole('button', { name: new RegExp(`^${name}\\b`) });
  // The first move saves the game.
  await cell('b3').click();
  await cell('c4').click();
  await page.evaluate(({ path, captured }) => {
    const key = Object.keys(sessionStorage).find((k) => sessionStorage.getItem(k)?.includes('"board"'))!;
    const state = JSON.parse(sessionStorage.getItem(key)!);
    const board = state.board.map((_: CheckersCell, i: number) =>
      i === path[0] ? 'w' : captured.includes(i) ? 'b' : null,
    );
    sessionStorage.setItem(key, JSON.stringify({ ...state, board, turn: 0 }));
  }, LAST_CAPTURE);
  await page.clock.install();
  await page.reload();
  await expect(cell('b1')).toBeEnabled();
  await page.clock.pauseAt(Date.now() + 60_000);
  for (const name of ['b1', 'd3', 'f5', 'h7']) await cell(name).dispatchEvent('click');
  // Nothing else gives the result away during the capture.
  const score = page.locator('.scoreline b').first();
  const notice = page.locator('.checkers-notice');
  await page.waitForTimeout(300);
  await expect(score).toHaveText('0');
  await expect(notice).toBeEmpty();
  const ms = await endAfter(page, 5000);
  expect(ms).toBeGreaterThanOrEqual(960);
  expect(ms).toBeLessThan(2500);
  await expect(score).toHaveText('1');
  await expect(notice).not.toBeEmpty();
});
