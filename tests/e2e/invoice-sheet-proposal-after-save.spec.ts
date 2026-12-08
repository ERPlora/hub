// Rows the assistant proposes for a section of a saved quote still wait in that section after «Save» (INVOICE-F40), in
// Chrome. On a quote with the section «Painting» and its walls, then the section «Upkeep», «Upkeep» is moved to the top
// by its row's menu and the assistant proposes a row for «Painting»; «Save», the copy of the quote the server sends back
// live after it, and accepting it leave the row in «Painting», which the next «Save» sends. The quote is deleted after.
// flow: INVOICE-F40, INVOICE-F36
import { expect, type Page, test } from '@playwright/test';

import { ask } from './assistant-panel';
import { api } from './hub-api';
import { deleteQuotes, pickInMenu } from './invoice-helpers';
import { closePanel, quoteSheet as sheet, TOOL } from './invoice-sheet-proposals';
import { login, saveSessionForTheSweep } from './login';
import { asks, call, playedTurn, says } from './played-turn';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { openAssistant, pressBarAction, topbar } from './topbar';

const CUSTOMER = `e2e Propuesta tras guardar ${stamp()}`;
const UPDATE = '/api/invoice/quotes/update';
let quote: { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/quotes');
  const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', {
    customer_name: CUSTOMER,
    lines: [
      { kind: 'section', description: 'Painting' },
      { description: 'Walls', quantity: '2', unit_price: 10000, tax_rate: '21' },
      { kind: 'section', description: 'Upkeep' },
    ],
  });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  quote = made.data;
  await context.close();
});

test.afterAll(() => deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`));

/** The table as it is painted, top to bottom: each row by its text, and «proposed» for rows that wait. */
function painted(page: Page): Promise<string[]> {
  return sheet(page)
    .locator('[data-testid]')
    .evaluateAll((nodes) =>
      nodes.flatMap((node) => {
        const id = node.getAttribute('data-testid') ?? '';
        if (/^sheet-proposal-\d+$/.test(id)) return ['proposed'];
        return /^sheet-row-\d+-description$/.test(id) ? [(node as HTMLInputElement).value] : [];
      }),
    );
}

/** «Move up» in the menu of the row «Upkeep», the third of the quote as it opens. */
async function raiseUpkeep(page: Page): Promise<void> {
  await pickInMenu(page, sheet(page).locator('[data-testid=sheet-row-3-more]'), 'sheet-row-3-menu', 'up');
}

/** «Save», once the server has answered and the sheet is still. */
async function save(page: Page): Promise<void> {
  const answered = page.waitForResponse((response) => response.url().endsWith(UPDATE) && response.ok());
  await pressBarAction(page, 'quote-sheet-save');
  await answered;
  await untilStill(page, 'the saved quote');
}

test('rows proposed for a section still wait in it after «Save», though a section was moved above it', async ({ page }) => {
  const turn = playedTurn(page);
  const sent: string[][] = [];
  page.on('request', (request) => {
    if (request.url().endsWith(UPDATE)) sent.push((request.postDataJSON() as { lines: { description: string }[] }).lines.map((line) => line.description));
  });
  await login(page, A, `/invoice/quotes/${quote.id}`);
  await saveSessionForTheSweep(page.context());
  await expect(topbar(page).locator('ion-title')).toContainText(quote.number);
  await expect(sheet(page)).toBeVisible();
  await expect.poll(() => painted(page)).toEqual(['Painting', 'Walls', 'Upkeep']);
  await raiseUpkeep(page);
  await raiseUpkeep(page);
  await expect.poll(() => painted(page)).toEqual(['Upkeep', 'Painting', 'Walls']);

  await openAssistant(page);
  turn.script.push(asks(call('p1', TOOL, { rows: [{ description: 'Pintura', price: 45 }], section: 'Painting' })), says('He propuesto «Pintura» en «Painting».'));
  await ask(page, 'añade una partida de pintura de 45 € en la sección Painting');
  await closePanel(page);
  await expect.poll(() => painted(page)).toEqual(['Upkeep', 'Painting', 'Walls', 'proposed']);

  await save(page);
  expect(sent).toEqual([['Upkeep', 'Painting', 'Walls']]);
  await expect.poll(() => painted(page)).toEqual(['Upkeep', 'Painting', 'Walls', 'proposed']);

  await sheet(page).locator('[data-testid=sheet-proposal-1-accept]').click();
  await expect.poll(() => painted(page)).toEqual(['Upkeep', 'Painting', 'Walls', 'Pintura']);
  await save(page);
  expect(sent.at(-1)).toEqual(['Upkeep', 'Painting', 'Walls', 'Pintura']);
});
