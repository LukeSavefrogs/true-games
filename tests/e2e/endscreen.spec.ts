import { expect, test, type Browser, type Page, type WebSocketRoute } from '@playwright/test';
import type { RoomView } from '@veroplay/shared';
import { open } from './helpers';

// The end screen waits for the last move to be shown, and no longer than that.
// Dice are random, so the last move is written into the room the server sends.

type State = Record<string, any>;

/** A started online game, seen by Anna: `show` changes the state of her room, `finish` also ends the game. */
async function startOnline(browser: Browser, game: string) {
  const anna = await (await browser.newContext()).newPage();
  const bruno = await (await browser.newContext()).newPage();
  let room: RoomView | undefined;
  let socket: WebSocketRoute;
  await anna.routeWebSocket(/socket\.io/, (ws) => {
    socket = ws;
    const server = ws.connectToServer();
    server.onMessage((message) => {
      const text = String(message);
      if (text.startsWith('42["room:update",')) room = JSON.parse(text.slice(2))[1];
      ws.send(message);
    });
  });

  await open(anna, `/game/${game}`);
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  await open(bruno, `/game/${game}`);
  await bruno.getByLabel('Il tuo nome').fill('Bruno');
  await bruno.getByPlaceholder('CODICE').fill(anna.url().split('/').pop()!);
  await bruno.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(anna.getByText('Bruno')).toBeVisible();
  await anna.clock.install();
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  await expect.poll(() => room?.status).toBe('playing');
  // The table loads apart from the page: it must be there to show the move.
  await expect(anna.locator('.room-game .game-area')).toBeVisible();
  // From here time goes on only in `endAfter`. A longer jump would time out the connection.
  await anna.clock.pauseAt(Date.now() + 5000);

  const send = (over: boolean, change: (state: State) => State) => {
    const state = room!.state as State;
    const result = over ? { winners: [state.players[0]] } : null;
    room = { ...room!, status: over ? 'finished' : 'playing', result, state: { ...state, ...change(state) } };
    socket.send(`42${JSON.stringify(['room:update', room])}`);
  };
  return {
    anna,
    show: (change: (state: State) => State) => send(false, change),
    finish: (change: (state: State) => State) => send(true, change),
  };
}

/** Lets time go by until the end screen shows: how long it took (ms), on the page's clock. */
async function endAfter(page: Page, max: number) {
  const step = 100;
  const end = page.locator('.end-screen');
  // The last move reaches the page.
  await page.waitForTimeout(300);
  for (let ms = 0; ms <= max; ms += step) {
    if (await end.isVisible()) return ms;
    await page.clock.runFor(step);
  }
  throw new Error(`No end screen after ${max} ms`);
}

/** The last roll of the Game of the Goose, square by square to the finish. */
const gooseWin = (from: number, dice: [number, number]) => (s: State) => ({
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
  const { anna, finish } = await startOnline(browser, 'goose');
  // Dice, then 2 more squares.
  finish(gooseWin(60, [1, 2]));
  const short = await endAfter(anna, 5000);
  expect(short).toBeGreaterThanOrEqual(1250);
  expect(short).toBeLessThan(3000);
});

test('Game of the Goose online: the result waits for a long last move', async ({ browser }) => {
  const { anna, finish } = await startOnline(browser, 'goose');
  // Two geese on the way: 26 more squares.
  finish(gooseWin(36, [3, 6]));
  expect(await endAfter(anna, 15_000)).toBeGreaterThanOrEqual(8450);
});

test('Board Rent online: the result follows the last roll', async ({ browser }) => {
  const { anna, finish } = await startOnline(browser, 'boardrent');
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
  const ms = await endAfter(anna, 7000);
  expect(ms).toBeGreaterThanOrEqual(1310);
  expect(ms).toBeLessThan(3000);
});

test('Ludo online: the result waits for the last pawn', async ({ browser }) => {
  const { anna, show, finish } = await startOnline(browser, 'ludo');
  const pawns = (last: number) => [
    [56, 56, 56, last],
    [-1, -1, -1, -1],
  ];
  show(() => ({ tokens: pawns(50), turn: 0, dice: 6 }));
  await anna.waitForTimeout(300);
  await anna.clock.runFor(500);
  finish(() => ({ tokens: pawns(56), dice: null, winner: 0 }));
  // 6 squares.
  const ms = await endAfter(anna, 5000);
  expect(ms).toBeGreaterThanOrEqual(720);
  expect(ms).toBeLessThan(2500);
});

/** White captures three pieces in a row, the last ones: b1, d3, f5, h7. */
const LAST_CAPTURE = { path: [1, 19, 37, 55], captured: [10, 28, 46] };

test('Italian Checkers online: the result waits for the last capture', async ({ browser }) => {
  const { anna, finish } = await startOnline(browser, 'checkers');
  finish((s) => ({
    board: s.board.map((_: unknown, cell: number) => (cell === 55 ? 'w' : null)),
    moves: s.moves + 1,
    last: { ...LAST_CAPTURE, taken: ['b', 'b', 'b'], promoted: false },
    winners: [0],
    end: 'pieces',
  }));
  // 3 jumps.
  const ms = await endAfter(anna, 5000);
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
    const board = state.board.map((_: unknown, i: number) => (i === path[0] ? 'w' : captured.includes(i) ? 'b' : null));
    sessionStorage.setItem(key, JSON.stringify({ ...state, board, turn: 0 }));
  }, LAST_CAPTURE);
  await page.clock.install();
  await page.reload();
  await expect(cell('b1')).toBeEnabled();
  await page.clock.pauseAt(Date.now() + 60_000);
  for (const name of ['b1', 'd3', 'f5', 'h7']) await cell(name).dispatchEvent('click');
  const ms = await endAfter(page, 5000);
  expect(ms).toBeGreaterThanOrEqual(960);
  expect(ms).toBeLessThan(2500);
});
