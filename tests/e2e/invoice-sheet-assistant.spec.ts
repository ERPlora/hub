// The assistant proposing on the open sheet of a quote (INVOICE-F40), in Chrome. With its turn played by the spec (the
// answer stream the Hub sends, so the page's tool runs as in a real turn), at three sizes: asked «añade una partida de
// pintura de 45 €», the item waits on the sheet marked as proposed, with Accept and Undo, and the total changes only
// once it is accepted; another one undone leaves the sheet as it was, and proposing saves nothing. What still waits
// changes by talking, in its place, and the model hears how it was left. With the panel open
// the sheet takes its narrow view by its own width, so no figure of a row is cut; on a window narrower than a tablet's
// the paper keeps its narrow margins whatever its desk measures. «Stop» while the round after the
// page's call, with a read of the Hub asked at once, is on its way leaves what the page did and lets the person ask
// again. Through the stack's SaaS and its e2e provider (README «El asistente»), the page's call goes through the real
// gateway, the round after it spends no message, and a price it cannot read proposes nothing. A change over a row
// already on the sheet (INVOICE-F42), accepted or typed by hand, waits over it, the old one struck, and the total
// changes only once it is accepted; one undone leaves the row on the sheet. What waits on a new quote keeps waiting once
// its first «Save» creates it and the page moves to the saved quote's address.
// flow: INVOICE-F40, INVOICE-F36, INVOICE-F42
import { writeFileSync } from 'node:fs';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { untilStill } from './still';
import { ask, lastAnswer, panel, send } from './assistant-panel';
import { saasSql } from './assistant-real';
import { closePanel, openNewQuote, quoteSheet as sheet, SIZES, TOOL } from './invoice-sheet-proposals';
import { asks, call, playedTurn, says } from './played-turn';
import { chats, panelSpec } from './provider-helpers';
import { cutFigures } from './sheet-figures';
import { openAssistant } from './topbar';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';

const PAINT = { rows: [{ description: 'Pintura', price: 45 }] };

const total = (page: Page): Locator => sheet(page).locator('[data-testid=sheet-totals-total]');
const proposal = (page: Page, id: number): Locator => sheet(page).locator(`[data-testid=sheet-proposal-${id}]`);

/** A capture of the page as it is, kept with the test's results too. */
async function keep(page: Page, flow: 'INVOICE-F40' | 'INVOICE-F42', name: string): Promise<void> {
  writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, `${flow}-${name}`));
}

/** The left and right edges of the price and the amount of the item in `row`. */
function figureColumns(row: Locator): Promise<number[]> {
  return row.locator('.sheet-row__price, .sheet-row__amount').evaluateAll((cells) =>
    cells.flatMap((cell) => {
      const box = cell.getBoundingClientRect();
      return [box.left, box.right];
    }),
  );
}

async function newQuote(page: Page): Promise<void> {
  await openNewQuote(page);
  await sheet(page).locator('[data-testid=sheet-row-1-description]').fill('Lijado');
  await sheet(page).locator('[data-testid=sheet-row-1-price]').fill('45');
  await untilStill(page, 'the new quote');
}

for (const size of SIZES) {
  test(`a partida proposed on the open quote waits for Accept or Undo, at ${size.width}`, async ({ page }) => {
    await page.setViewportSize(size);
    const turn = playedTurn(page);
    const saves: string[] = [];
    page.on('request', (request) => request.method() !== 'GET' && request.url().includes('/api/invoice/') && saves.push(request.url()));
    await newQuote(page);
    await expect(total(page)).toContainText(/54[.,]45/);

    await openAssistant(page);
    turn.script.push(asks(call('p1', TOOL, PAINT)), says('He propuesto «Pintura» al final de la tabla.'));
    await ask(page, 'añade una partida de pintura de 45 €');
    expect(turn.offered(0)).toEqual([TOOL]);
    expect(turn.bodies[1].pending).toBeUndefined();
    expect(turn.bodies[1].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'p1', content: expect.stringContaining('"where":"at the end of the table"') });
    await expect(lastAnswer(page)).toContainText('He propuesto');
    if (size.width > 400) {
      await untilStill(page, 'the sheet beside the panel');
      expect(await cutFigures(sheet(page))).toEqual([]);
      await keep(page, 'INVOICE-F40', `panel-${size.width}x${size.height}`);
    }

    await closePanel(page);
    await expect(proposal(page, 1)).toContainText('Pintura');
    await expect(proposal(page, 1).locator('[data-testid=sheet-proposal-1-accept]')).toBeVisible();
    await expect(proposal(page, 1).locator('[data-testid=sheet-proposal-1-undo]')).toBeVisible();
    await expect(total(page)).toContainText(/54[.,]45/);
    expect(await cutFigures(sheet(page))).toEqual([]);
    const [proposed, written] = await Promise.all([figureColumns(proposal(page, 1)), figureColumns(sheet(page).locator('[data-testid=sheet-row-1]'))]);
    expect(proposed.length).toBe(4);
    expect(proposed.every((edge, index) => Math.abs(edge - written[index]) <= 2), 'the proposed item’s price and amount in the table’s columns').toBe(true);
    if (size.width > 400) {
      const tops = await proposal(page, 1).locator('.sheet-row__price, .sheet-row__amount').evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().top)));
      expect(new Set(tops).size, 'on a wide paper, the proposed item’s price and amount on one line').toBe(1);
    }
    await proposal(page, 1).scrollIntoViewIfNeeded();
    await keep(page, 'INVOICE-F40', `proposed-${size.width}x${size.height}`);

    await proposal(page, 1).locator('[data-testid=sheet-proposal-1-accept]').click();
    await expect(proposal(page, 1)).toHaveCount(0);
    await expect(total(page)).toContainText(/108[.,]90/);
    await expect(sheet(page).locator('.sheet-row--item')).toHaveCount(2);

    await openAssistant(page);
    turn.script.push(asks(call('p2', TOOL, { rows: [{ description: 'Barniz', price: 10 }] })), says('He propuesto «Barniz».'));
    await ask(page, 'y otra de barniz a 10');
    await closePanel(page);
    await proposal(page, 2).locator('[data-testid=sheet-proposal-2-undo]').click();
    await expect(proposal(page, 2)).toHaveCount(0);
    await expect(total(page)).toContainText(/108[.,]90/);
    await expect(sheet(page).locator('.sheet-row--item')).toHaveCount(2);
    expect(saves).toEqual([]);
  });
}

test('on a window between a phone’s and a tablet’s the paper keeps its narrow margins', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await newQuote(page);
  expect(await sheet(page).evaluate((paper) => getComputedStyle(paper).paddingLeft)).toBe('16px');
});

test('«Stop» while the round after the page’s call, with a read of the Hub, is on its way keeps what the page did', async ({ page }) => {
  const turn = playedTurn(page);
  await newQuote(page);
  await openAssistant(page);
  turn.script.push(asks(call('h1', 'invoice__quote__list', {}), call('p1', TOOL, PAINT)), null);
  await ask(page, 'mira mis presupuestos y añade una partida de pintura de 45 €', { settle: false });
  await expect.poll(() => turn.bodies.length).toBe(2);
  expect(turn.bodies[1].pending?.map((pending) => pending.name)).toEqual(['invoice__quote__list']);
  expect(turn.bodies[1].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'p1' });
  await panel(page).locator('[data-testid="assistant-stop"]').click();
  await expect(send(page)).toBeVisible();
  turn.release();

  turn.script.push(says('De acuerdo.'));
  await ask(page, 'gracias');
  await expect(lastAnswer(page)).toContainText('De acuerdo.');
  expect(turn.offered(2)).toEqual([TOOL]);
  await closePanel(page);
  await expect(proposal(page, 1)).toContainText('Pintura');
  await expect(total(page)).toContainText(/54[.,]45/);
});

test('what still waits changes by talking before it is accepted, and the model hears how it was left', async ({ page }) => {
  const turn = playedTurn(page);
  await newQuote(page);
  await openAssistant(page);
  turn.script.push(asks(call('p1', TOOL, { ...PAINT, blocks: [{ title: 'Nota', body: 'Dos manos' }] })), says('He propuesto la pintura y una nota.'));
  await ask(page, 'añade una partida de pintura de 45 € y una nota: dos manos');
  turn.script.push(asks(call('p2', TOOL, { change: [{ row: 'Pintura', price: 50 }, { block: 'Nota', remove: true }] })), says('Hecho.'));
  await ask(page, 'mejor a 50 € y quita la nota');
  expect(turn.bodies[3].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'p2', content: expect.stringContaining('"changed":"row «Pintura»"') });

  await closePanel(page);
  await expect(proposal(page, 1).locator('.sheet-row__price')).toHaveText(/50[.,]00/);
  await expect(proposal(page, 2)).toHaveCount(0);
  await expect(total(page)).toContainText(/54[.,]45/);
  await proposal(page, 1).locator('[data-testid=sheet-proposal-1-accept]').click();
  await expect(total(page)).toContainText(/114[.,]95/);
});

test('a change over a row already on the sheet waits over it until it is accepted, and one undone leaves the row', async ({ page }) => {
  const turn = playedTurn(page);
  await newQuote(page);
  await saveSessionForTheSweep(page.context());
  await openAssistant(page);
  turn.script.push(asks(call('p1', TOOL, { change: [{ row: 'Lijado', price: 50 }] })), says('He propuesto subir el lijado a 50 €.'));
  await ask(page, 'sube el lijado a 50 €');
  await closePanel(page);
  await expect(proposal(page, 1)).toContainText('Lijado');
  await expect(total(page)).toContainText(/54[.,]45/);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await untilStill(page, 'the sheet with the change waiting');
    expect(await cutFigures(sheet(page))).toEqual([]);
    await proposal(page, 1).scrollIntoViewIfNeeded();
    await keep(page, 'INVOICE-F42', `edit-${size.width}x${size.height}`);
  }
  await proposal(page, 1).locator('[data-testid=sheet-proposal-1-accept]').click();
  await expect(proposal(page, 1)).toHaveCount(0);
  await expect(total(page)).toContainText(/60[.,]50/);

  await openAssistant(page);
  turn.script.push(asks(call('p2', TOOL, { change: [{ row: 'Lijado', remove: true }] })), says('Hecho.'));
  await ask(page, 'quita el lijado');
  await closePanel(page);
  await expect(proposal(page, 2)).toContainText('Lijado');
  await expect(total(page)).toContainText(/60[.,]50/);
  await proposal(page, 2).locator('[data-testid=sheet-proposal-2-undo]').click();
  await expect(proposal(page, 2)).toHaveCount(0);
  await expect(sheet(page).locator('.sheet-row--item')).toHaveCount(1);
  await expect(total(page)).toContainText(/60[.,]50/);
});

test('what waits on a new quote keeps waiting once its first «Save» creates it, at the saved quote’s address', async ({ page }) => {
  const turn = playedTurn(page);
  await newQuote(page);
  await openAssistant(page);
  turn.script.push(asks(call('p1', TOOL, { ...PAINT, blocks: [{ title: 'Nota', body: 'Dos manos' }], change: [{ row: 'Lijado', price: 50 }] })), says('Hecho.'));
  await ask(page, 'sube el lijado a 50 €, añade una partida de pintura de 45 € y una nota: dos manos');
  await closePanel(page);
  await expect(sheet(page).locator('.sheet-proposal')).toHaveCount(3);
  await sheet(page).locator('[data-testid=sheet-customer-name]').fill('Reformas Mar');
  await shown(page).locator('[data-testid=quote-sheet-save]').click();
  await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
  await untilStill(page, 'the saved quote');
  await expect(sheet(page).locator('.sheet-proposal')).toHaveCount(3);
  await expect(proposal(page, 3)).toContainText('Lijado');
  await expect(total(page)).toContainText(/54[.,]45/);
  await proposal(page, 3).locator('[data-testid=sheet-proposal-3-accept]').click();
  await expect(total(page)).toContainText(/60[.,]50/);
});

test.describe('through the real gateway', () => {
  const provider = panelSpec();
  const spent = () => saasSql("select coalesce(sum(messages), 0) from assistant_assistantusage u join hubs_hub h on h.id = u.hub_id where h.slug = 'a'");

  test('the page’s call goes through erplora.com, the round after it spends no message, and a price it cannot read proposes nothing', async ({ page }) => {
    await newQuote(page);
    await openAssistant(page);
    await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify(PAINT)}`);
    await expect(lastAnswer(page)).toHaveText(/^(Done\.|Hecho\.)$/);
    expect(spent()).toBe('1');
    const tools = chats(provider()).map(({ body }) => (body as { tools: { function: { name: string } }[] }).tools.map((tool) => tool.function.name));
    expect(tools.length).toBeGreaterThan(1);
    expect(tools.every((names) => names.includes(TOOL))).toBe(true);

    await ask(page, `E2E-ASK ${TOOL} ${JSON.stringify({ rows: [{ description: 'Barniz', price: 'barato' }] })}`);
    await expect(lastAnswer(page)).toHaveText(/^(I have not done it\.|No lo he hecho\.)$/);
    await closePanel(page);
    await expect(sheet(page).locator('.sheet-proposal')).toHaveCount(1);
    await expect(proposal(page, 1)).toContainText('Pintura');
    await expect(total(page)).toContainText(/54[.,]45/);
  });
});
