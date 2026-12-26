import { readFile } from 'node:fs/promises';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { open, SHORT_TIMERS_URL } from './helpers';

const QUESTIONS = [
  'Chi? (lui)',
  'Chi? (lei)',
  'Dove?',
  'Quando?',
  'Cosa facevano?',
  'Lui dice a lei…',
  'Lei dice a lui…',
  "Com'è finita?",
];

async function answer(page: Page, question: string, text: string) {
  await page.getByLabel(question).fill(text);
  await page.getByRole('button', { name: 'Finisci il turno' }).click();
}

/** Anna, the host, and Bruno in a game that has just started. */
async function startGame(browser: Browser, prepare?: (anna: Page) => Promise<void>) {
  const anna = await (await browser.newContext()).newPage();
  const bruno = await (await browser.newContext()).newPage();

  await prepare?.(anna);
  await open(anna, '/game/papersecrets');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const code = anna.url().split('/').pop()!;
  await open(bruno, '/game/papersecrets');
  await bruno.getByLabel('Il tuo nome').fill('Bruno');
  await bruno.getByPlaceholder('CODICE').fill(code);
  await bruno.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(anna.getByRole('combobox', { name: /^Round/ })).toHaveText('1 round');
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();
  return { anna, bruno };
}

test('online room: two players fold the sheets and read the stories', async ({ browser }) => {
  // Each answer waits for its sheet to fold.
  test.setTimeout(120_000);
  const { anna, bruno } = await startGame(browser);

  for (const [q, question] of QUESTIONS.entries()) {
    await expect(anna.getByText(`Domanda ${q + 1} di 8`)).toBeVisible();
    // Nothing written before shows on the sheet.
    if (q > 0) await expect(bruno.getByText(`Anna ${q - 1}`)).toHaveCount(0);
    if (q === 2) {
      // A reload keeps what is being written.
      await anna.getByLabel(question).fill('Anna 2');
      await anna.waitForTimeout(300);
      await anna.reload();
      await expect(anna.getByLabel(question)).toHaveValue('Anna 2');
      await anna.getByRole('button', { name: 'Finisci il turno' }).click();
    } else {
      await answer(anna, question, `Anna ${q}`);
    }
    await expect(anna.getByText('Foglio piegato! In attesa degli altri partecipanti… (1/2 pronti)')).toBeVisible();
    await answer(bruno, question, `Bruno ${q}`);
  }

  // The host unfolds the sheets, in random order. With two players each alternates their answers.
  // Nobody sees who wrote what, until the host shows it to everyone.
  await expect(anna.getByRole('heading', { name: 'Storia 1' })).toBeVisible();
  await expect(bruno.getByRole('heading', { name: 'Storia 1' })).toBeVisible();
  await expect(bruno.locator('.ps-by')).toHaveCount(0);
  await expect(bruno.getByRole('button', { name: 'Mostra i nomi' })).toHaveCount(0);
  await anna.getByRole('button', { name: 'Mostra i nomi' }).click();
  const title = anna.getByRole('heading', { name: 'Il foglietto di' });
  await expect(title).toBeVisible();
  const [first, second] = (await title.innerText()).endsWith('Anna') ? ['Anna', 'Bruno'] : ['Bruno', 'Anna'];
  await expect(bruno.getByText('Anna apre i foglietti per tutti.')).toBeVisible();
  for (const page of [anna, bruno]) {
    await expect(page.getByRole('heading', { name: `Il foglietto di ${first}` })).toBeVisible();
    await expect(page.locator('.ps-by')).toHaveCount(8);
    await expect(page.getByText(`${first} 0`)).toBeVisible();
    await expect(page.getByText(`${second} 1`)).toBeVisible();
    await expect(page.getByText(`${second} 7`)).toBeVisible();
  }
  // The image of the story opens in a window: Anna's browser only downloads it, Bruno's has a share menu.
  await anna.evaluate(() => Object.assign(navigator, { canShare: () => false }));
  await anna.getByRole('button', { name: 'Esporta come immagine' }).click();
  const annaImage = anna.getByRole('dialog', { name: 'Esporta come immagine' });
  await expect(annaImage.getByRole('img')).toBeVisible();
  // The story is written on it: a failed drawing would leave only the paper.
  const ink = await annaImage.getByRole('img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = Object.assign(document.createElement('canvas'), {
      width: img.naturalWidth,
      height: img.naturalHeight,
    });
    const context = canvas.getContext('2d')!;
    context.drawImage(img, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] < 80 && data[i + 1] < 80) dark++;
    return dark;
  });
  expect(ink).toBeGreaterThan(5_000);
  await expect(annaImage.getByRole('button', { name: 'Condividi' })).toHaveCount(0);
  const download = anna.waitForEvent('download');
  await annaImage.getByRole('link', { name: 'Scarica' }).click();
  expect((await download).suggestedFilename()).toBe('Segreti di carta 1-1.jpg');
  const jpeg = await readFile(await (await download).path());
  expect(jpeg.subarray(0, 3).toString('hex')).toBe('ffd8ff');
  await annaImage.getByRole('button', { name: 'Chiudi' }).click();
  await bruno.evaluate(() =>
    Object.assign(navigator, {
      canShare: () => true,
      share: async ({ files }: ShareData) => Object.assign(window, { shared: files![0].name }),
    }),
  );
  await bruno.getByRole('button', { name: 'Esporta come immagine' }).click();
  const brunoImage = bruno.getByRole('dialog', { name: 'Esporta come immagine' });
  await brunoImage.getByRole('button', { name: 'Condividi' }).click();
  await bruno.waitForFunction(() => 'shared' in window);
  expect(await bruno.evaluate(() => (window as { shared?: string }).shared)).toBe('Segreti di carta 1-1.jpg');
  await anna.getByRole('button', { name: 'Prossima storia' }).click();
  // The window stays open when the host moves on.
  await expect(bruno.locator('.ps-paper').getByText(`${second} 0`)).toBeVisible();
  await expect(brunoImage.getByRole('img')).toBeVisible();
  await brunoImage.getByRole('button', { name: 'Chiudi' }).click();
  await expect(bruno.getByRole('heading', { name: `Il foglietto di ${second}` })).toBeVisible();
  await expect(bruno.getByText(`${second} 0`)).toBeVisible();
  await anna.getByRole('button', { name: 'Nascondi i nomi' }).click();
  await expect(bruno.getByRole('heading', { name: 'Storia 2' })).toBeVisible();
  await anna.getByRole('button', { name: 'Fine' }).click();

  // Everyone can read every story again, and play a new game.
  await expect(bruno.getByText('Partita finita!')).toBeVisible();
  await bruno.getByRole('button', { name: 'Riduci per vedere il tavolo' }).click();
  await expect(bruno.getByRole('heading', { name: 'Tutte le storie' })).toBeVisible();
  // The names stay as the host left them.
  await bruno.getByRole('tab', { name: 'Storia 1' }).click();
  await expect(bruno.getByText(`${first} 6`)).toBeVisible();
  await expect(bruno.locator('.ps-by')).toHaveCount(0);
  await expect(anna.getByRole('button', { name: 'Nuova partita' })).toBeVisible();
});

test('an answer can be changed until everyone has sent theirs', async ({ browser }) => {
  const { anna, bruno } = await startGame(browser);
  const field = anna.getByLabel(QUESTIONS[0]);
  await field.fill('Un gatto');
  // Enter doesn't fold the sheet.
  await field.press('Enter');
  await anna.waitForTimeout(1_500);
  await expect(field).toHaveValue('Un gatto');
  await expect(bruno.getByText('Pronti: 0/2')).toBeVisible();
  await anna.getByRole('button', { name: 'Finisci il turno' }).click();
  await expect(bruno.getByText('Pronti: 1/2')).toBeVisible();

  await anna.getByRole('button', { name: 'Modifica risposta' }).click();
  await expect(field).toHaveValue('Un gatto');
  await expect(field).toBeFocused();
  await expect(bruno.getByText('Pronti: 0/2')).toBeVisible();
  // The question waits for Anna.
  await answer(bruno, QUESTIONS[0], 'Bruno 0');
  await expect(anna.getByText('Pronti: 1/2')).toBeVisible();
  await answer(anna, QUESTIONS[0], 'Un cane');
  await expect(anna.getByText('Domanda 2 di 8')).toBeVisible();
});

test.describe(() => {
  test.use({ baseURL: SHORT_TIMERS_URL });

  test('a change not finished in time leaves the answer already sent', async ({ browser }) => {
    test.setTimeout(120_000);
    const sent: string[] = [];
    const { anna } = await startGame(browser, async (page) => {
      page.on('websocket', (ws) => ws.on('framesent', ({ payload }) => sent.push(String(payload))));
    });
    await answer(anna, QUESTIONS[0], 'Un gatto blu');
    await anna.getByRole('button', { name: 'Modifica risposta' }).click();
    await anna.getByLabel(QUESTIONS[0]).fill('Un ga');
    await expect(anna.getByText('Domanda 2 di 8')).toBeVisible({ timeout: 35_000 });
    expect(sent.some((frame) => frame.includes('"Un gatto blu"'))).toBe(true);
    expect(sent.some((frame) => frame.includes('"Un ga"'))).toBe(false);
  });

  test('an answer is not sent before its time', async ({ browser }) => {
    test.setTimeout(120_000);
    const { anna, bruno } = await startGame(browser);
    await anna.getByLabel(QUESTIONS[0]).fill('Un pingu');
    // More than half of the time goes by before Bruno's answer updates Anna's screen.
    await anna.waitForTimeout(11_000);
    await answer(bruno, QUESTIONS[0], 'Bruno 0');
    await expect(anna.getByText('Pronti: 1/2')).toBeVisible();
    await anna.waitForTimeout(1_000);
    await expect(anna.getByLabel(QUESTIONS[0])).toHaveValue('Un pingu');
    await expect(anna.getByText('Pronti: 1/2')).toBeVisible();
  });
});

test('an answer lost on the way is sent again', async ({ browser }) => {
  let lost = 0;
  const { anna } = await startGame(browser, async (page) => {
    await page.routeWebSocket(/socket\.io/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((message) => {
        if (lost === 0 && String(message).includes('Un pinguino')) lost++;
        else server.send(message);
      });
    });
  });
  await answer(anna, QUESTIONS[0], 'Un pinguino');
  await expect(anna.getByText('Foglio piegato! In attesa degli altri partecipanti… (1/2 pronti)')).toBeVisible({
    timeout: 20_000,
  });
  expect(lost).toBe(1);
});
