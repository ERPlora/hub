// A quote invoiced in parts in Chrome (apps/invoice/WORKBOOK.md, INVOICE-F35): «Convert into invoice» opens the sheet of
// its invoice, not issued yet, with all the quote says; there a row is retold and lowered, a section with its item and
// the footnote are taken away and «Attention of» is emptied, and issuing it leaves the quote «Partially invoiced» with
// that invoice. Converting it again brings only what is left, and issuing that leaves it «Invoiced» with both. The first
// invoice rectified in full gives its hours back: the quote is «Partially invoiced» again and converting it brings them.
// A section invoiced in full, with a note among its rows, does not come back with the rest, neither its title nor its
// note. Each step is captured in the three sizes. What the run makes is deleted: the quotes first, then the invoices and
// the card.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { a4, cleanInvoices, deleteQuotes, flowShots, issueSheet, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { topbar } from './topbar';

const RUN = stamp();
const CUSTOMER = `e2e Presupuesto por partes ${RUN}`;
const ROWS = [
  { kind: 'section', description: 'Labour' },
  { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' },
  { kind: 'note', description: 'Done on site' },
  { kind: 'section', description: 'Supplies' },
  { description: 'Materials', quantity: '2.5', unit_price: 1999, tax_rate: '10' },
];
type Quote = { id: string; number: string };
let quote: Quote;
let labourFirst: Quote;

async function acceptedQuote(context: BrowserContext, customerId: string): Promise<Quote> {
  const made = await api<Quote>(context, A, 'POST', '/invoice/quotes', {
    customer_id: customerId,
    customer_name: CUSTOMER,
    customer_contact: 'Luis Lema',
    notes: 'Prices valid for 30 days.',
    lines: ROWS,
  });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  expect((await api(context, A, 'POST', '/invoice/quotes/accept', { quote_id: made.data.id })).status).toBe(200);
  return made.data;
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const card = await createCard(context, { name: CUSTOMER, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  quote = await acceptedQuote(context, card.id);
  labourFirst = await acceptedQuote(context, card.id);
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
  cleanCards();
});

async function openQuote(page: Page, of: Quote = quote): Promise<Locator> {
  await page.goto(`${A}/invoice/quotes/${of.id}`);
  await expect(topbar(page).locator('ion-title')).toContainText(of.number);
  return shown(page);
}

/** «Convert into invoice» on the quote: the sheet of its next invoice, with the card's tax ID. */
async function convert(page: Page, of: Quote = quote): Promise<Locator> {
  await shown(page).locator('[data-testid=quote-sheet-convert]').click();
  await page.waitForURL(new RegExp(`/invoice/quotes/${of.id}/invoice$`));
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue('B12345674');
  return sheet;
}

/** The sheet painted, its series chosen. */
async function paper(page: Page): Promise<void> {
  await expect(shown(page).locator('[data-testid=invoice-sheet-paper]')).toBeVisible();
  await expect(shown(page).locator('[data-testid=invoice-create-series]')).toHaveJSProperty('value', 'FACT');
}

/** What each row of the sheet says, in its order. */
const rowTexts = (sheet: Locator): Promise<string[]> =>
  sheet.locator('textarea.sheet-row__description').evaluateAll((rows) => rows.map((row) => (row as HTMLTextAreaElement).value));

async function numberOf(page: Page, id: string): Promise<string> {
  const read = await api<{ number: string }>(page.context(), A, 'GET', `/invoice/invoices/detail?invoice_id=${id}`);
  return read.data.number;
}

test('INVOICE-F35: a quote invoiced a week at a time is partially invoiced, and invoiced once nothing is left', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await openQuote(page);
  const sheet = await convert(page);
  await expect(sheet.locator('[data-testid=sheet-row-2-description]')).toHaveValue('Hours of work');
  await expect(sheet.locator('[data-testid=sheet-footnote]')).toHaveValue('Prices valid for 30 days.');
  await flowShots(page, 'INVOICE-F35-parts-1-sheet', paper);

  // The first week: eight hours, retold, without the supplies, the footnote or «Attention of».
  await sheet.locator('[data-testid=sheet-row-2-description]').fill('Hours of work, first week');
  await sheet.locator('[data-testid=sheet-row-2-qty]').fill('8');
  await sheet.locator('[data-testid=sheet-row-5-more]').click();
  await page.locator('[data-testid=sheet-row-5-menu-remove]').last().click();
  await expect(sheet.locator('[data-testid=sheet-row-5]')).toHaveCount(0);
  await sheet.locator('[data-testid=sheet-row-4-more]').click();
  await page.locator('[data-testid=sheet-row-4-menu-remove]').last().click();
  await expect(sheet.locator('[data-testid=sheet-row-4]')).toHaveCount(0);
  await sheet.locator('[data-testid=sheet-block-footnote-more]').click();
  await page.locator('[data-testid=sheet-block-footnote-menu-remove]').last().click();
  await expect(sheet.locator('[data-testid=sheet-footnote]')).toHaveCount(0);
  await sheet.locator('[data-testid=sheet-contact]').fill('');
  await expect(sheet.locator('[data-testid=sheet-contact]')).toHaveValue('');
  await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText(/387[.,]20/);
  await flowShots(page, 'INVOICE-F35-parts-2-edited', paper);
  const first = await issueSheet(page);
  await expect(shown(page).locator('[data-testid=invoice-document-quote-link]')).toHaveText(quote.number);
  await flowShots(page, 'INVOICE-F35-parts-3-issued', async (p) => {
    await expect(a4(p).locator('table.doc-grid').first()).toBeVisible();
  });
  const issued = await api<{ notes: string; customer_contact: string; lines: { kind: string; description: string; quantity: string }[] }>(
    page.context(),
    A,
    'GET',
    `/invoice/invoices/detail?invoice_id=${first}`,
  );
  expect(issued.data.lines.map((line) => [line.kind, line.description, Number(line.quantity)])).toEqual([
    ['section', 'Labour', 0],
    ['item', 'Hours of work, first week', 8],
    ['note', 'Done on site', 0],
  ]);
  expect([issued.data.notes, issued.data.customer_contact]).toEqual(['', '']);

  // Back on the quote: partially invoiced, with its invoice, and converted again.
  const firstNumber = await numberOf(page, first);
  const partly = await openQuote(page);
  await expect(partly.locator('[data-testid=quote-sheet-status]')).toHaveText('Partially invoiced');
  await expect(partly.locator('[data-testid=quote-sheet-answered]')).toContainText(`Partially invoiced in ${firstNumber}`);
  await flowShots(page, 'INVOICE-F35-parts-4-partially-invoiced', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-sheet-convert]')).toBeVisible();
  });

  // What is left: the twelve hours with their section and the note, and the supplies.
  const rest = await convert(page);
  await expect(rest.locator('[data-testid=sheet-row-2-description]')).toHaveValue('Hours of work');
  await expect(rest.locator('[data-testid=sheet-row-2-qty]')).toHaveValue('12');
  await expect(rest.locator('[data-testid=sheet-row-5-qty]')).toHaveValue('2.5');
  await flowShots(page, 'INVOICE-F35-parts-5-what-is-left', paper);
  const second = await issueSheet(page);

  const done = await openQuote(page);
  await expect(done.locator('[data-testid=quote-sheet-status]')).toHaveText('Invoiced');
  await expect(done.locator('[data-testid=quote-sheet-answered]')).toContainText(`Invoiced in ${firstNumber} and ${await numberOf(page, second)}`);
  await expect(done.locator('[data-testid=quote-sheet-convert]')).toHaveCount(0);

  // The first invoice rectified in full: its eight hours are left to invoice again.
  const rectified = await api(page.context(), A, 'POST', '/invoice/invoices/rectify', { invoice_id: first, reason: 'e2e' });
  expect(rectified.status, JSON.stringify(rectified.data)).toBeLessThan(300);
  const back = await openQuote(page);
  await expect(back.locator('[data-testid=quote-sheet-status]')).toHaveText('Partially invoiced');
  await expect(back.locator('[data-testid=quote-sheet-invoice-link]')).toHaveCount(2);
  await flowShots(page, 'INVOICE-F35-parts-6-rectified', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-sheet-convert]')).toBeVisible();
  });
  const again = await convert(page);
  await expect(again.locator('[data-testid=sheet-row-2-description]')).toHaveValue('Hours of work');
  await expect(again.locator('[data-testid=sheet-row-2-qty]')).toHaveValue('8');
  await expect(again.locator('[data-testid=sheet-row-5]')).toHaveCount(0);
  await flowShots(page, 'INVOICE-F35-parts-7-given-back', paper);
});

test('INVOICE-F35: converting again leaves out a section invoiced in full, its title and its note', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await openQuote(page, labourFirst);
  const sheet = await convert(page, labourFirst);
  await sheet.locator('[data-testid=sheet-row-5-more]').click();
  await page.locator('[data-testid=sheet-row-5-menu-remove]').last().click();
  await expect(sheet.locator('[data-testid=sheet-row-5]')).toHaveCount(0);
  await sheet.locator('[data-testid=sheet-row-4-more]').click();
  await page.locator('[data-testid=sheet-row-4-menu-remove]').last().click();
  await expect(sheet.locator('[data-testid=sheet-row-4]')).toHaveCount(0);
  await expect.poll(() => rowTexts(sheet)).toEqual(['Labour', 'Hours of work', 'Done on site']);
  await issueSheet(page);

  await openQuote(page, labourFirst);
  const rest = await convert(page, labourFirst);
  await expect.poll(() => rowTexts(rest)).toEqual(['Supplies', 'Materials']);
  await flowShots(page, 'INVOICE-F35-parts-8-section-invoiced-left-out', paper);
  const second = await issueSheet(page);
  const issued = await api<{ lines: { kind: string; description: string; quantity: string }[] }>(
    page.context(),
    A,
    'GET',
    `/invoice/invoices/detail?invoice_id=${second}`,
  );
  expect(issued.data.lines.map((line) => [line.kind, line.description, Number(line.quantity)])).toEqual([
    ['section', 'Supplies', 0],
    ['item', 'Materials', 2.5],
  ]);
});
