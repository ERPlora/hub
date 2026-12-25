// A section, an item and a note written in several lines, with Enter, read in those lines on the A4 the screen frames:
// the page of an issued invoice (INVOICE-F17) and of an answered quote, the very page their PDF prints (INVOICE-F18,
// INVOICE-F33), in the three sizes. What it makes is deleted after.
// flow: INVOICE-F17, INVOICE-F33

import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { a4, cleanInvoices, deleteQuotes, FLOW_VIEWPORTS, issueByHand, openInvoice, readyToInvoice } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { stamp } from './sale-helpers';
import { A } from './stack';

const CUSTOMER = `e2e Estudio Luz ${stamp()}`;
const SECTION = 'Wedding\nCeremony and party';
const ITEM = 'Studio session\nIncludes make-up\nIncludes 10 copies';
const NOTE = 'Proofs by e-mail\nPrints in a week';
const ROWS = [
  { kind: 'section', description: SECTION },
  { description: ITEM, quantity: '1', unit_price: 15000, tax_rate: '21' },
  { kind: 'note', description: NOTE },
];
let invoice: { id: string; number: string };
let quote: { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  invoice = await issueByHand(context, { customer_name: CUSTOMER, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3', lines: ROWS });
  const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: ROWS });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  quote = made.data;
  expect((await api(context, A, 'POST', '/invoice/quotes/accept', { quote_id: quote.id })).status).toBe(200);
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
});

/** The rows of the A4 in `frame` as the screen draws them: innerText keeps a line break only where one is seen. */
async function expectRowsInTheirLines(page: Page, frame?: string): Promise<void> {
  const sheet = a4(page, frame);
  expect(await sheet.locator('tr.section td').innerText()).toBe(SECTION);
  expect(await sheet.locator('tbody td.desc').innerText()).toBe(ITEM);
  expect(await sheet.locator('tr.note td').innerText()).toBe(NOTE);
}

for (const size of FLOW_VIEWPORTS) {
  test(`INVOICE-F17 at ${size.label}: the issued invoice reads each row in the lines it was written in`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/invoices');
    await saveSessionForTheSweep(page.context());
    await openInvoice(page, invoice);
    await expectRowsInTheirLines(page);
  });

  test(`INVOICE-F33 at ${size.label}: the answered quote reads each row in the lines it was written in`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, `/invoice/quotes/${quote.id}`);
    await expect(a4(page, 'quote-sheet-document')).toContainText(quote.number);
    await expectRowsInTheirLines(page, 'quote-sheet-document');
  });
}
