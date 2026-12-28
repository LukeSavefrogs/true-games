import { readFile } from 'node:fs/promises';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { open, SHORT_TIMERS_URL } from './helpers';

/** Draws a line across the sheet, with a finger or the mouse. */
async function drawLine(page: Page, from: number, to: number) {
  const box = (await page.locator('.dp-area .dp-paper').boundingBox())!;
  await page.mouse.move(box.x + box.width * from, box.y + box.height * from);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to, box.y + box.height * to, { steps: 8 });
  await page.mouse.up();
}

const sentence = (page: Page) => page.locator('.dp-area .dp-sentence');
// The strokes on the sheet (the canvas also draws its own background).
const strokes = (page: Page) => page.locator('.dp-area .dp-paper path');

/** Players in a room, the host first. */
async function roomOf(browser: Browser, ...names: string[]) {
  const pages: Page[] = [];
  let code = '';
  for (const name of names) {
    const page = await (await browser.newContext()).newPage();
    await open(page, '/game/drawpass');
    await page.getByLabel('Il tuo nome').fill(name);
    if (code) {
      await page.getByPlaceholder('CODICE').fill(code);
      await page.getByRole('button', { name: 'Entra', exact: true }).click();
    } else {
      await page.getByRole('button', { name: 'Crea una stanza' }).click();
    }
    await expect(page).toHaveURL(/\/room\/\w{4}$/);
    code = page.url().split('/').pop()!;
    pages.push(page);
  }
  return pages;
}

async function choosePhrases(page: Page, option: string) {
  await page.getByRole('combobox', { name: /^Frasi da disegnare/ }).click();
  await page.getByRole('option', { name: option }).click();
}

test('online room: two players play DrawPass to the final albums', async ({ browser }) => {
  const anna = await (await browser.newContext()).newPage();
  // A different screen: drawings must look the same on both.
  const bruno = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();

  await open(anna, '/game/drawpass');
  await anna.getByLabel('Il tuo nome').fill('Anna');
  await anna.getByRole('button', { name: 'Crea una stanza' }).click();
  await expect(anna).toHaveURL(/\/room\/\w{4}$/);
  const code = anna.url().split('/').pop()!;
  await expect(anna.getByText('Numero di turni')).toHaveCount(0);
  await open(bruno, '/game/drawpass');
  await bruno.getByLabel('Il tuo nome').fill('Bruno');
  await bruno.getByPlaceholder('CODICE').fill(code);
  await bruno.getByRole('button', { name: 'Entra', exact: true }).click();
  await expect(anna.getByRole('combobox', { name: /^Numero di turni/ })).toHaveText(/^4/);
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();

  // Turn 1: each draws a sentence of the game that the other doesn't see.
  await expect(anna.getByText('Turno 1 di 4')).toBeVisible();
  const given = await sentence(anna).innerText();
  expect(await sentence(bruno).innerText()).not.toBe(given);
  await expect(bruno.getByText(given)).toHaveCount(0);
  // On a low computer screen the tools stay beside the sheet: no scrolling to send.
  await expect(bruno.getByRole('button', { name: 'Invia' })).toBeInViewport({ ratio: 1 });
  await expect(anna.getByRole('button', { name: "Annulla l'ultima modifica" })).toBeDisabled();
  // Undo, clear and a reload halfway through the drawing.
  await drawLine(anna, 0.2, 0.8);
  // The colors open from their button and close once one is chosen; the brushes take it.
  await anna.getByRole('button', { name: 'Colore: Inchiostro' }).click();
  await anna.getByRole('button', { name: 'Rosso' }).click();
  await expect(anna.getByRole('button', { name: 'Azzurro' })).toHaveCount(0);
  await expect(anna.getByRole('button', { name: 'Colore: Rosso' })).toBeVisible();
  for (const dot of await anna.locator('.dp-dot').all())
    await expect(dot).toHaveCSS('background-color', 'rgb(220, 59, 59)');
  await anna.getByRole('button', { name: 'Pennarello: Tratto medio' }).click();
  await anna.getByRole('button', { name: 'Tratto spesso', exact: true }).click();
  await drawLine(anna, 0.4, 0.6);
  await drawLine(anna, 0.1, 0.3);
  await expect(strokes(anna)).toHaveCount(3);
  // A sheet cleared by mistake comes back; redo clears it again.
  const undo = anna.getByRole('button', { name: "Annulla l'ultima modifica" });
  const more = anna.getByRole('button', { name: 'Altri strumenti' });
  const redo = anna.getByRole('menuitem', { name: 'Ripeti la modifica annullata' });
  await more.click();
  await expect(redo).toBeDisabled();
  await anna.getByRole('menuitem', { name: 'Pulisci il foglio' }).click();
  await expect(strokes(anna)).toHaveCount(0);
  await undo.click();
  await expect(strokes(anna)).toHaveCount(3);
  await more.click();
  await redo.click();
  await expect(strokes(anna)).toHaveCount(0);
  await undo.click();
  await undo.click();
  await expect(strokes(anna)).toHaveCount(2);
  // A narrower screen (e.g. a turned phone) shrinks the drawing with its sheet.
  const screen = anna.viewportSize()!;
  await anna.setViewportSize({ width: 360, height: 740 });
  await expect
    .poll(async () => {
      const paper = (await anna.locator('.dp-area .dp-paper').boundingBox())!;
      const sheet = (await anna.locator('.dp-area .dp-sheet').boundingBox())!;
      return paper.width < 340 && Math.abs(paper.width - sheet.width) < 1;
    })
    .toBe(true);
  // Small phones, upright and on their side: the sheet and the button to send, without scrolling.
  for (const size of [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
  ]) {
    await anna.setViewportSize(size);
    await expect(anna.locator('.dp-area .dp-paper')).toBeInViewport({ ratio: 1 });
    await expect(anna.getByRole('button', { name: 'Invia' })).toBeInViewport({ ratio: 1 });
  }
  await anna.setViewportSize(screen);
  await anna.waitForTimeout(500); // the draft is saved once the finger pauses
  await anna.reload();
  await expect(strokes(anna)).toHaveCount(2);
  await more.click();
  await anna.getByRole('menuitem', { name: 'Pulisci il foglio' }).click();
  await expect(strokes(anna)).toHaveCount(0);
  await anna.getByRole('button', { name: "Annulla l'ultima modifica" }).click();
  await expect(strokes(anna)).toHaveCount(2);
  await anna.getByRole('button', { name: 'Invia' }).click();
  await expect(anna.getByText('Pronti: 1/2')).toBeVisible();
  // The bar shows who is done.
  await expect(anna.locator('.game-bar .seat', { hasText: 'Anna' }).getByLabel('Pronto')).toBeVisible();
  await drawLine(bruno, 0.5, 0.9);
  await bruno.getByRole('button', { name: 'Gomma' }).click();
  await drawLine(bruno, 0.6, 0.7);
  await bruno.getByRole('button', { name: 'Invia' }).click();

  // Turn 2: the drawing arrives whole, at the same place on the other screen.
  await expect(bruno.getByText('Che cosa rappresenta?')).toBeVisible();
  await expect(sentence(bruno)).toHaveCount(0);
  await expect(strokes(bruno)).toHaveCount(2);
  const start = await strokes(bruno).first().getAttribute('d');
  const [x, y] = start!
    .match(/^M ([\d.]+),([\d.]+)/)!
    .slice(1)
    .map(Number);
  expect(Math.abs(x - 120)).toBeLessThan(4);
  expect(Math.abs(y - 120)).toBeLessThan(4);
  await expect(strokes(anna)).toHaveCount(2);
  for (const page of [anna, bruno]) {
    await page.getByLabel('La tua risposta').fill('Non ne ho idea');
    await page.getByRole('button', { name: 'Invia' }).click();
  }

  // Turns 3 and 4: a new sentence to draw, not the guess, then the last guess.
  for (const page of [anna, bruno]) {
    await expect(page.getByText('Turno 3 di 4')).toBeVisible();
    await expect(sentence(page)).not.toHaveText(['Non ne ho idea']);
    await expect(sentence(page)).not.toHaveText([given]);
    await drawLine(page, 0.3, 0.7);
  }
  for (const page of [anna, bruno]) await page.getByRole('button', { name: 'Invia' }).click();
  for (const page of [anna, bruno]) await page.getByLabel('La tua risposta').fill('Parole molto lunghe '.repeat(6));
  for (const page of [anna, bruno]) await page.getByRole('button', { name: 'Invia' }).click();

  // Reveal: the host turns the pages for both.
  await expect(anna.getByRole('button', { name: 'Precedente' })).toBeDisabled();
  await expect(bruno.getByText('Anna sfoglia gli album per tutti.')).toBeVisible();
  await expect(bruno.getByRole('button', { name: 'Successivo' })).toHaveCount(0);
  const tv = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await open(tv, `/watch/${code}`);
  await anna.getByRole('button', { name: 'Giocatori' }).click();
  await expect(anna.locator('.bar-list').getByText('1 schermo spettatore')).toBeVisible();
  await anna.keyboard.press('Escape');
  await expect(anna.locator('.bar-list')).toBeHidden();
  // Sentences and drawings take the same room: the buttons stay under the finger.
  const buttons = await anna.locator('.dp-nav').boundingBox();
  await anna.getByRole('button', { name: 'Successivo' }).click();
  // The spectator screen shows the drawing big, and whole.
  await expect(strokes(tv)).toHaveCount(2);
  const paper = () => tv.locator('.dp-area .dp-paper').boundingBox();
  await expect.poll(async () => (await paper())!.width).toBeGreaterThan(360); // once it has popped in
  const shown = (await paper())!;
  expect(shown.y + shown.height).toBeLessThan(720);
  for (const page of [anna, bruno]) {
    await expect(page.getByText('2/6')).toBeVisible();
    await expect(strokes(page)).toHaveCount(2);
  }
  expect(await anna.locator('.dp-nav').boundingBox()).toEqual(buttons);
  for (let i = 0; i < 10; i++) {
    expect(await anna.locator('.dp-nav').boundingBox()).toEqual(buttons);
    await anna.getByRole('button', { name: 'Successivo' }).click();
    await expect(bruno.getByText(`${((i + 2) % 6) + 1}/6`)).toBeVisible();
  }
  // A phone on its side: the longest guess stays inside its square, and the square on the screen.
  await tv.setViewportSize({ width: 740, height: 360 });
  await expect(sentence(tv)).toContainText('Parole molto lunghe');
  await expect(sentence(tv)).toBeInViewport({ ratio: 1 });
  expect(await sentence(tv).evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
  await tv.setViewportSize({ width: 1280, height: 720 });
  await anna.getByRole('button', { name: 'Fine' }).click();

  // The end: no winner, every album to look at, and a new game together.
  for (const page of [anna, bruno]) {
    await expect(page.getByText('Partita finita!')).toBeVisible();
    await expect(page.locator('.dp-summary .dp-step')).toHaveCount(6);
  }
  // All the drawings together: a tap opens one, with the sentence it was made from.
  await anna.getByRole('button', { name: 'Riduci per vedere il tavolo' }).click();
  await anna.getByRole('tab', { name: 'Tutti i disegni' }).click();
  await expect(anna.locator('.dp-gallery li')).toHaveCount(4);
  await anna.locator('.dp-gallery button', { hasText: given }).click();
  const picture = anna.getByRole('dialog', { name: 'Disegno di Anna' });
  await expect(picture.getByText(given)).toBeVisible();
  await expect(picture.locator('.dp-paper path')).toHaveCount(2);
  await picture.getByRole('button', { name: 'Chiudi' }).click();
  await anna.getByRole('button', { name: 'Mostra il risultato' }).click();
  // On the spectator screen sentences are as big as drawings, even the longest ones.
  const boxes = tv.locator('.dp-summary .dp-step > :not(figcaption)');
  await expect(boxes).toHaveCount(6);
  await expect
    .poll(() =>
      boxes.evaluateAll((all) => {
        const sizes = all.flatMap((e) => [(e as HTMLElement).offsetWidth, (e as HTMLElement).offsetHeight]);
        return Math.max(...sizes) - Math.min(...sizes);
      }),
    )
    .toBeLessThan(5);
  // It turns to the next album by itself.
  await expect(tv.locator('.dp-tabs [aria-selected="true"]')).toHaveText('Bruno', { timeout: 20_000 });
  for (const page of [anna, bruno]) {
    await page.getByRole('button', { name: 'Nuova partita' }).click();
  }
  await expect(anna.getByRole('button', { name: 'Inizia la partita' })).toBeVisible();
});

test.describe(() => {
  test.use({ baseURL: SHORT_TIMERS_URL });

  test('DrawPass: what is on the sheet is sent when the time ends', async ({ browser }) => {
    test.setTimeout(120_000);
    const pages = await roomOf(browser, 'Anna', 'Bruno', 'Carla');
    const [anna, bruno, carla] = pages;
    await expect(anna.getByText('Carla')).toBeVisible();
    // Three players: as many turns as players, nothing to choose.
    await expect(anna.getByText('Numero di turni')).toHaveCount(0);
    // The sentences can come from the game: then it starts from the drawing.
    await choosePhrases(anna, 'Generate dal gioco');
    await expect(anna.getByRole('combobox', { name: /^Lingua/ })).toHaveText('Italiano');
    await choosePhrases(anna, 'Scritte dai giocatori');
    await expect(anna.getByRole('combobox', { name: /^Lingua/ })).toHaveCount(0);
    await anna.getByRole('button', { name: 'Inizia la partita' }).click();

    // Anna and Bruno only type; Carla does nothing.
    await anna.getByLabel('La tua frase').fill('Frase di Anna');
    await bruno.getByLabel('La tua frase').fill('Frase di Bruno');
    await expect(anna.getByText('Frase di Bruno')).toBeVisible({ timeout: 30_000 });
    await expect(carla.getByText('Frase di Anna')).toBeVisible();
    await expect(bruno.getByText('Chi doveva scrivere non ha fatto in tempo')).toBeVisible();

    // Anna's finger is still on the sheet when the time ends.
    const box = (await anna.locator('.dp-area .dp-paper').boundingBox())!;
    await anna.mouse.move(box.x + 40, box.y + 40);
    await anna.mouse.down();
    await anna.mouse.move(box.x + 200, box.y + 200, { steps: 5 });
    for (const page of [bruno, carla]) {
      await drawLine(page, 0.2, 0.5);
      await page.getByRole('button', { name: 'Invia' }).click();
    }
    await expect(anna.getByText('Il tempo sta per finire!')).toBeVisible({ timeout: 30_000 });
    await expect(carla.getByText('Che cosa rappresenta?')).toBeVisible({ timeout: 30_000 });
    for (const page of pages) await expect(strokes(page)).toHaveCount(1);
  });
});

test('DrawPass: three players draw the sentences of the game', async ({ browser }) => {
  const pages = await roomOf(browser, 'Anna', 'Bruno', 'Carla');
  await expect(pages[0].getByText('Carla')).toBeVisible();
  await choosePhrases(pages[0], 'Generate dal gioco');
  await pages[0].getByRole('button', { name: 'Inizia la partita' }).click();
  for (const page of pages) {
    await expect(page.getByText('Turno 1 di 3')).toBeVisible();
    await expect(sentence(page)).toBeVisible();
  }
  expect(new Set(await Promise.all(pages.map((p) => sentence(p).innerText()))).size).toBe(3);

  // A second finger on undo, redo or clear does nothing until the stroke is finished.
  const page = pages[0];
  await page.setViewportSize({ width: 1280, height: 800 });
  const tool = (name: string) => page.getByRole('button', { name });
  await drawLine(page, 0.1, 0.3);
  await drawLine(page, 0.3, 0.5);
  await drawLine(page, 0.5, 0.7);
  await tool("Annulla l'ultima modifica").click();
  await tool("Annulla l'ultima modifica").click();
  await expect(strokes(page)).toHaveCount(1);
  const box = (await page.locator('.dp-area .dp-paper').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.8);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.8, { steps: 4 });
  for (const name of ['Ripeti la modifica annullata', "Annulla l'ultima modifica", 'Pulisci il foglio']) {
    await tool(name).evaluate((button: HTMLElement) => button.click());
  }
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.8, { steps: 4 });
  await page.mouse.up();
  await expect(strokes(page)).toHaveCount(2);
  await expect(tool('Ripeti la modifica annullata')).toBeDisabled();
  await tool("Annulla l'ultima modifica").click();
  await expect(strokes(page)).toHaveCount(1);
});

test('Macaron: copy the drawings, then guess the word', async ({ browser }) => {
  test.setTimeout(120_000);
  const pages = await roomOf(browser, 'Anna', 'Bruno');
  const [anna, bruno] = pages;
  await anna.getByText('Copia a memoria').click();
  await expect(bruno.getByRole('radio', { name: /^Macaron/ })).toBeChecked();
  // With two players there would be nothing to copy.
  await expect(anna.getByText('Per Macaron servono almeno 3 giocatori')).toBeVisible();
  await expect(anna.getByRole('button', { name: 'Inizia la partita' })).toHaveCount(0);
  const carla = await (await browser.newContext()).newPage();
  await open(carla, '/game/drawpass');
  await carla.getByLabel('Il tuo nome').fill('Carla');
  await carla.getByPlaceholder('CODICE').fill(anna.url().split('/').pop()!);
  await carla.getByRole('button', { name: 'Entra', exact: true }).click();
  pages.push(carla);
  await anna.getByRole('button', { name: 'Inizia la partita' }).click();

  const words: string[] = [];
  const sheet = (page: Page) => page.locator('.dp-work > .dp-paper');
  async function draw(page: Page, lines: number) {
    const box = (await sheet(page).boundingBox())!;
    for (let i = 1; i <= lines; i++) {
      await page.mouse.move(box.x + box.width * 0.2, box.y + (box.height * i) / 5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.8, box.y + (box.height * i) / 5, { steps: 5 });
      await page.mouse.up();
    }
    await expect(sheet(page).locator('path')).toHaveCount(lines);
    await page.getByRole('button', { name: 'Invia' }).click();
  }
  for (const page of pages) {
    await expect(page.getByText('Turno 1 di 3')).toBeVisible();
    words.push(await sentence(page).innerText());
  }
  expect(new Set(words).size).toBe(3);
  for (const page of pages) await draw(page, 1);

  // The drawing to copy is only looked at, with nothing to write or draw.
  const seen = (page: Page) => page.getByRole('img', { name: 'Disegno da copiare' });
  for (const page of pages) {
    await expect(page.getByText('Memorizzalo!')).toBeVisible();
    await expect(sheet(page).locator('path')).toHaveCount(1);
    await expect(seen(page)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.dp-area').getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Invia' })).toHaveCount(0);
    for (const word of words) await expect(page.getByText(word, { exact: true })).toHaveCount(0);
  }
  // Then it disappears and leaves an empty sheet: a reload doesn't bring it back.
  for (const page of pages) {
    await expect(page.getByText('Copialo a memoria')).toBeVisible({ timeout: 15_000 });
    await expect(seen(page)).toHaveCount(0);
    await expect(sheet(page).locator('path')).toHaveCount(0);
  }
  await anna.reload();
  await expect(anna.getByText('Copialo a memoria')).toBeVisible();
  await expect(seen(anna)).toHaveCount(0);
  // The sheet and the button to send fit on every screen, without scrolling.
  const screen = anna.viewportSize()!;
  for (const size of [
    { width: 360, height: 640 },
    { width: 640, height: 360 },
    { width: 1280, height: 720 },
    { width: 768, height: 1024 },
  ]) {
    await anna.setViewportSize(size);
    for (const part of [sheet(anna), anna.getByRole('button', { name: 'Invia' })])
      await expect(part).toBeInViewport({ ratio: 1 });
  }
  await anna.setViewportSize(screen);
  for (const page of pages) await draw(page, 2);

  for (const page of pages) {
    await expect(page.getByText('Che parola è?')).toBeVisible();
    await expect(strokes(page)).toHaveCount(2);
    await page.getByLabel('La tua risposta').fill('Un macaron');
  }
  for (const page of pages) await page.getByRole('button', { name: 'Invia' }).click();

  // The whole chain: the word, the drawing, its copy and the guess.
  for (const caption of ['Parola da disegnare', /ha disegnato$/, /ha copiato$/, /ha capito$/]) {
    await expect(bruno.locator('.dp-reveal figcaption')).toHaveText(caption);
    await anna.getByRole('button', { name: 'Successivo' }).click();
  }
  await anna.getByRole('button', { name: 'Salta' }).click();
  for (const page of pages) {
    await expect(page.getByText('+15 punti')).toBeVisible();
    await expect(page.locator('.dp-summary .dp-step')).toHaveCount(4);
  }

  // The gallery has a row for each word: the original, then its copy.
  await anna.getByRole('button', { name: 'Riduci per vedere il tavolo' }).click();
  await anna.getByRole('tab', { name: 'Tutti i disegni' }).click();
  const chains = anna.locator('.dp-chains section');
  await expect(chains).toHaveCount(3);
  expect((await chains.locator('h3').allInnerTexts()).sort()).toEqual([...words].sort());
  for (const chain of await chains.all()) await expect(chain.locator('li b')).toHaveText(['Originale', 'Copia 1']);
  await chains.first().getByRole('button').nth(1).click();
  await expect(anna.getByRole('dialog', { name: /^Copia 1 di / })).toBeVisible();
  await anna.getByRole('button', { name: 'Chiudi' }).click();
  // On a small phone a row scrolls by itself, without making the page wider.
  await anna.setViewportSize({ width: 320, height: 640 });
  const row = chains.first().locator('ul');
  await expect.poll(() => row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeGreaterThan(0);
  expect(await anna.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test.describe(() => {
  test.use({ baseURL: SHORT_TIMERS_URL });

  test('Sketch & Guess: guess the drawing while it is made', async ({ browser }) => {
    test.setTimeout(120_000);
    const pages = await roomOf(browser, 'Anna', 'Bruno', 'Carla');
    const [anna, bruno, carla] = pages;
    await expect(anna.getByText('Carla')).toBeVisible();

    // The host picks the mode from its card: the others see it, but can't change it.
    const mode = (page: Page, name: RegExp) => page.getByRole('radio', { name });
    await expect(mode(anna, /^Classica/)).toBeChecked();
    await anna.getByText('Indovina prima degli altri').click();
    await expect(mode(bruno, /^Sketch & Guess/)).toBeChecked();
    await expect(bruno.getByText('Prima indovini, più punti fai.')).toBeVisible();
    await bruno.getByText('Scrivi, disegna, indovina').click();
    await expect(mode(bruno, /^Sketch & Guess/)).toBeChecked();
    await expect(anna.getByRole('combobox', { name: /^Frasi da disegnare/ })).toHaveCount(0);
    await anna.getByRole('combobox', { name: /^Numero di giri/ }).click();
    await anna.getByRole('option', { name: '2', exact: true }).click();
    await expect(bruno.getByRole('combobox', { name: /^Numero di giri/ })).toHaveText('2');
    // The others know how many words the host has written, not which ones.
    await anna.getByLabel('Parole personalizzate').fill('Zanzariera, Portaombrelli');
    await expect(bruno.getByText('Parole personalizzate: 2')).toBeVisible();
    await expect(bruno.getByText('Zanzariera')).toHaveCount(0);
    const tv = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    await open(tv, `/watch/${anna.url().split('/').pop()}`);
    await anna.getByRole('button', { name: 'Inizia la partita' }).click();

    const words: string[] = [];
    for (let turn = 0; turn < 6; turn++) {
      const drawer = pages[turn % 3];
      const [first, second] = pages.filter((p) => p !== drawer);
      const drawerName = ['Anna', 'Bruno', 'Carla'][turn % 3];
      await expect(first.getByText(`Turno di ${drawerName}: sta scegliendo la parola…`)).toBeVisible({
        timeout: 15_000,
      });
      await drawer.locator('.sk-choices button').first().click();
      const word = await sentence(drawer).innerText();
      await expect(drawer.getByLabel('La tua risposta')).toHaveCount(0);
      await expect(first.getByText(word, { exact: true })).toHaveCount(0);
      await expect(first.getByRole('img', { name: /^Parola di \d+ letter/ })).toBeVisible();

      if (turn > 0 && turn < 3) await drawLine(drawer, 0.2, 0.8);
      words.push(word);
      if (turn === 0) {
        await expect(drawer.getByText(`Tocca a te! Disegna "${word}"`)).toBeVisible();
        await expect(first.getByText('Guarda il disegno e scrivi la parola in chat')).toBeVisible();
        // The stroke is seen while the finger is still on the sheet, then undo and a reload.
        const box = (await drawer.locator('.dp-area .dp-paper').boundingBox())!;
        await drawer.mouse.move(box.x + 40, box.y + 40);
        await drawer.mouse.down();
        await drawer.mouse.move(box.x + 200, box.y + 200, { steps: 8 });
        for (const page of [first, second, tv]) await expect(strokes(page)).toHaveCount(1);
        await drawer.mouse.up();
        await drawLine(drawer, 0.7, 0.3);
        await expect(strokes(first)).toHaveCount(2);
        await drawer.getByRole('button', { name: "Annulla l'ultima modifica" }).click();
        await expect(strokes(first)).toHaveCount(1);
        await drawer.reload();
        await expect(strokes(drawer)).toHaveCount(1);
        await drawLine(drawer, 0.2, 0.8);
        await expect(strokes(first)).toHaveCount(2);
        // Small phones, upright and on their side: what to look at and where to write, without scrolling.
        const screen = first.viewportSize()!;
        for (const size of [
          { width: 360, height: 640 },
          { width: 640, height: 360 },
        ]) {
          await first.setViewportSize(size);
          await expect(first.locator('.dp-area .dp-paper')).toBeInViewport({ ratio: 1 });
          await expect(first.getByLabel('La tua risposta')).toBeInViewport({ ratio: 1 });
        }
        await first.setViewportSize(screen);
        // A wrong answer is for everyone, a near one only for its author (and the drawer).
        await first.getByLabel('La tua risposta').fill('qwertyuiop');
        await first.keyboard.press('Enter');
        await expect(second.getByRole('log')).toContainText('qwertyuiop');
        await first.getByLabel('La tua risposta').fill(`${word}x`);
        await first.getByRole('button', { name: 'Invia' }).click();
        await expect(first.getByText('Fuochino!')).toBeVisible();
        await expect(second.getByText('Fuochino!')).toHaveCount(0);
      }
      await first.getByLabel('La tua risposta').fill(word.toUpperCase());
      await first.getByRole('button', { name: 'Invia' }).click();
      await expect(first.getByText('Hai indovinato!')).toBeVisible();
      await expect(first.getByLabel('La tua risposta')).toHaveCount(0);
      await expect(second.getByRole('log')).toContainText('ha indovinato!');
      await expect(second.getByText(word, { exact: true })).toHaveCount(0);
      await second.getByLabel('La tua risposta').fill(word);
      await second.getByRole('button', { name: 'Invia' }).click();
      for (const page of [...pages, tv]) await expect(page.getByText(`La parola era "${word}"`)).toBeVisible();
    }
    // The host shows the drawings to everyone, then the ranking comes.
    for (const page of [...pages, tv]) {
      await expect(page.locator('.dp-reveal').getByText(words[0])).toBeVisible({ timeout: 15_000 });
      await expect(page.getByText('Anna ha disegnato')).toBeVisible();
      await expect(strokes(page)).toHaveCount(2);
    }
    await expect(bruno.getByText('Anna mostra i disegni a tutti.')).toBeVisible();
    await expect(bruno.getByRole('button', { name: 'Successivo' })).toHaveCount(0);
    for (const at of [2, 3]) {
      await anna.getByRole('button', { name: 'Successivo' }).click();
      for (const page of [...pages, tv]) await expect(page.getByText(`${at}/3`)).toBeVisible();
    }
    await expect(anna.locator('.dp-nav').getByRole('button', { name: 'Classifica' })).toBeVisible();
    // From any page but the last, the host can skip to the ranking.
    await expect(anna.getByRole('button', { name: 'Salta' })).toHaveCount(0);
    await anna.getByRole('button', { name: 'Precedente' }).click();
    await expect(bruno.getByText('2/3')).toBeVisible();
    await expect(bruno.getByRole('button', { name: 'Salta' })).toHaveCount(0);
    await anna.getByRole('button', { name: 'Salta' }).click();
    for (const page of [...pages, tv]) {
      await expect(page.getByText('Classifica finale')).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('.sk-podium li')).toHaveCount(3);
    }
    // The host had scrolled the lobby down to start the game: the ranking is still seen from the top.
    await anna.waitForTimeout(500);
    expect(await anna.evaluate(() => window.scrollY)).toBe(0);
    // Under the ranking, the drawings of the turns where something was drawn.
    for (const page of pages) await expect(page.locator('.dp-gallery li')).toHaveCount(3);
    await bruno.getByRole('button', { name: 'Riduci per vedere il tavolo' }).click();
    await bruno.locator('.dp-gallery button').first().click();
    await expect(
      bruno.getByRole('dialog', { name: 'Disegno di Anna' }).getByText(words[0], { exact: true }),
    ).toBeVisible();
    await bruno.getByRole('button', { name: 'Successivo' }).click();
    await expect(
      bruno.getByRole('dialog', { name: 'Disegno di Bruno' }).getByText(words[1], { exact: true }),
    ).toBeVisible();
    // One can be kept as an image, then the window is back to the drawings.
    await bruno.evaluate(() => Object.assign(navigator, { canShare: () => false }));
    const image = bruno.getByRole('dialog', { name: 'Esporta come immagine' });
    await bruno.getByRole('dialog').getByRole('button', { name: 'Esporta come immagine' }).click();
    await expect(image.getByRole('img', { name: 'Disegno di Bruno' })).toBeVisible({ timeout: 15_000 });
    await expect(image.getByRole('link', { name: 'Scarica' })).toHaveAttribute(
      'download',
      `DrawPass - ${words[1]}.jpg`,
    );
    await image.getByRole('button', { name: 'Chiudi' }).click();
    await bruno.getByRole('button', { name: 'Precedente' }).click();
    await expect(bruno.getByRole('dialog', { name: 'Disegno di Anna' })).toBeVisible();
    await bruno.getByRole('button', { name: 'Chiudi' }).click();
    // Everyone can keep them all together; the spectator screen can't.
    await bruno.getByRole('button', { name: 'Esporta come immagine' }).click();
    await expect(image.getByRole('img')).toBeVisible({ timeout: 15_000 });
    await expect(carla.getByRole('button', { name: 'Esporta come immagine' })).toHaveCount(1);
    await expect(tv.getByRole('button', { name: 'Esporta come immagine' })).toHaveCount(0);
    // The spectator screen shows them after the ranking, by itself.
    await expect(tv.locator('.dp-gallery li')).toHaveCount(3, { timeout: 15_000 });
    const download = bruno.waitForEvent('download');
    await image.getByRole('link', { name: 'Scarica' }).click();
    expect((await download).suggestedFilename()).toBe('DrawPass - Tutti i disegni.jpg');
    const jpeg = await readFile(await (await download).path());
    expect(jpeg.subarray(0, 3).toString('hex')).toBe('ffd8ff');
  });
});
