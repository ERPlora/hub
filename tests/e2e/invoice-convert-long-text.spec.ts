// «Convert into invoice» on an accepted quote whose free blocks run over several lines: on the sheet of its invoice each
// block's text reads whole as soon as the sheet opens, at the three sizes, with nothing left under the box's edge.
// flow: INVOICE-F35
import { expect, type Locator, test } from '@playwright/test';

import { api } from './hub-api';
import { capture } from './captures';
import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { cleanInvoices, deleteQuotes, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';
import { topbar } from './topbar';

const RUN = stamp();
const CUSTOMER = `e2e Presupuesto textos largos ${RUN}`;
const BLOCKS = [
  { kind: 'text', title: 'Alcance', body: 'Toma de datos en obra.\nProyecto de ejecución.\nDirección de obra hasta el final.' },
  { kind: 'lines' },
  { kind: 'text', title: 'Forma de pago', body: 'Mitad por adelantado.\nEl resto, a la entrega.' },
  { kind: 'annex', title: 'Planos', body: 'Planta baja.\nPlanta primera.' },
];
let quote: { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const card = await createCard(context, { name: CUSTOMER, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  const line = { description: 'Proyecto', quantity: '1', unit_price: 120000, tax_rate: '21' };
  const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', { customer_id: card.id, customer_name: CUSTOMER, lines: [line], blocks: BLOCKS });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  quote = made.data;
  expect((await api(context, A, 'POST', '/invoice/quotes/accept', { quote_id: quote.id })).status).toBe(200);
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
  cleanCards();
});

/** The free blocks whose text runs under their box's edge, each with the pixels left hidden. */
function cutBlocks(sheet: Locator): Promise<string[]> {
  return sheet.locator('textarea.sheet-text__body').evaluateAll((areas) =>
    (areas as HTMLTextAreaElement[])
      .filter((area) => area.scrollHeight - area.clientHeight > 1)
      .map((area) => `${area.dataset.testid ?? ''}: ${area.scrollHeight - area.clientHeight}px hidden`),
  );
}

for (const size of THREE_SIZES) {
  test(`INVOICE-F35: the blocks of several lines read whole on the invoice's sheet at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await login(page, A, `/invoice/quotes/${quote.id}`);
    await expect(topbar(page).locator('ion-title')).toContainText(quote.number);
    await shown(page).locator('[data-testid=quote-sheet-convert]').click();
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}\/invoice$/);
    const sheet = shown(page);
    await expect(sheet.locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue('B12345674');
    await expect(sheet.locator('textarea.sheet-text__body')).toHaveCount(3);

    await expect.poll(() => cutBlocks(sheet)).toEqual([]);
    await sheet.locator('textarea.sheet-text__body').first().scrollIntoViewIfNeeded();
    await capture(page, `invoice-convert-long-text-${size.width}x${size.height}`);
  });
}
