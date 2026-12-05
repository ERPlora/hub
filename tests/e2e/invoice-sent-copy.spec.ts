// The PDF each email carried (INVOICE-F43) in Chrome: every email that left, on the page of an invoice and on the sheet of
// a quote, downloads from its line the very PDF its customer got. A quote sent at 100 €, changed to 150 € and sent again
// keeps both: each line gives what left in it, and «Download PDF» gives the quote as it is now. The line and its button
// fit, in Spanish, on a phone, a tablet and a desktop.
import { readFileSync } from 'node:fs';

import { type BrowserContext, type Download, expect, type Locator, type Page, test } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { A, api, login, shown, signedInSpanish } from './helpers';
import { cleanInvoices, deleteQuotes, flowShots, issueByHand, openInvoice, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { topbar } from './topbar';

const CUSTOMER = `e2e Copia enviada ${stamp()}`;
const ADDRESS = 'reformas.lema@example.com';
const line = (unit_price: number) => ({ description: 'Hours of work', quantity: '1', unit_price, tax_rate: '21' });
let invoice: { id: string; number: string };
let quote: { id: string; number: string };

interface EmailList {
  emails: { status: string; copied: boolean }[];
}

/** Sends the document by email through its API and waits until the mail server took it and its copy was kept. */
async function sent(context: BrowserContext, send: string, list: string, body: object): Promise<void> {
  const before = (await api<EmailList>(context, A, 'GET', `${list}?${new URLSearchParams(body as Record<string, string>)}`)).data.emails.length;
  const res = await api(context, A, 'POST', send, body);
  expect(res.status, JSON.stringify(res.data)).toBeLessThan(300);
  await expect
    .poll(async () => {
      const read = await api<EmailList>(context, A, 'GET', `${list}?${new URLSearchParams(body as Record<string, string>)}`);
      return read.data.emails.length > before && read.data.emails[0].status === 'sent' && read.data.emails[0].copied;
    })
    .toBe(true);
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const card = await createCard(context, { name: CUSTOMER, email: ADDRESS, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  invoice = await issueByHand(context, { customer_id: card.id, customer_name: CUSTOMER, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3', lines: [line(10000)] });
  await sent(context, '/invoice/emails/send', '/invoice/emails', { invoice_id: invoice.id });

  const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', { customer_id: card.id, customer_name: CUSTOMER, lines: [line(10000)] });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  quote = made.data;
  await sent(context, '/invoice/quote_emails/send', '/invoice/quote_emails', { quote_id: quote.id });
  const changed = await api(context, A, 'POST', '/invoice/quotes/update', { quote_id: quote.id, lines: [line(15000)] });
  expect(changed.status, JSON.stringify(changed.data)).toBe(200);
  await sent(context, '/invoice/quote_emails/send', '/invoice/quote_emails', { quote_id: quote.id });
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
  cleanCards();
});

/** The name and the words of a downloaded PDF, as a reader of its own opens it. */
async function read(download: Promise<Download>): Promise<{ name: string; words: string }> {
  const file = await download;
  const document = await getDocument({ data: new Uint8Array(readFileSync((await file.path()) as string)) }).promise;
  const texts: string[] = [];
  for (let n = 1; n <= document.numPages; n += 1) {
    const { items } = await (await document.getPage(n)).getTextContent();
    texts.push(...items.map((item) => ('str' in item ? item.str : '')));
  }
  return { name: file.suggestedFilename(), words: texts.join(' ').replace(/\s+/g, ' ') };
}

/** Presses the download button of the `index`-th email line (the newest first) and reads the PDF it saves. */
function copyOf(lines: Locator, index: number, page: Page): Promise<{ name: string; words: string }> {
  const download = page.waitForEvent('download');
  void lines.nth(index).locator('[data-testid$=-emailed-action]').click();
  return read(download);
}

async function openQuote(page: Page): Promise<void> {
  await page.goto(`${A}/invoice/quotes/${quote.id}`);
  await expect(topbar(page).locator('ion-title')).toContainText(quote.number);
  await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toBeVisible();
}

const invoiceLines = (page: Page): Locator => shown(page).locator('[data-testid=invoice-document-emailed]');
const quoteLines = (page: Page): Locator => shown(page).locator('[data-testid=quote-sheet-emailed]');

test('an invoice’s email downloads from its line the PDF its customer got, under the invoice’s number', async ({ page }) => {
  await login(page, A, '/invoice/invoices');
  await openInvoice(page, invoice);
  await expect(invoiceLines(page)).toHaveCount(1);
  const button = invoiceLines(page).locator('[data-testid=invoice-document-emailed-action]');
  await expect(button.locator('button')).toHaveAccessibleName('Download the sent PDF');
  await expect(button).toHaveAttribute('title', 'Download the sent PDF');
  await expect(button).toHaveText('');

  const pdf = await copyOf(invoiceLines(page), 0, page);

  expect(pdf.name).toBe(`${invoice.number}.pdf`);
  expect(pdf.words).toContain(invoice.number);
  expect(pdf.words).toContain(CUSTOMER);
  await flowShots(page, 'INVOICE-F43-invoice', async (shot) => {
    await expect(invoiceLines(shot).locator('[data-testid=invoice-document-emailed-action]')).toBeVisible();
  });
});

test('a quote sent, changed and sent again gives in each line what left in it', async ({ page }) => {
  await login(page, A, '/invoice/quotes');
  await openQuote(page);
  await expect(quoteLines(page)).toHaveCount(2);
  await expect(quoteLines(page).locator('[data-testid=quote-sheet-emailed-action]')).toHaveCount(2);

  const newest = await copyOf(quoteLines(page), 0, page);
  const first = await copyOf(quoteLines(page), 1, page);

  expect([newest.name, first.name]).toEqual([`${quote.number}.pdf`, `${quote.number}.pdf`]);
  expect(first.words).toMatch(/121[.,]00/);
  expect(first.words).not.toMatch(/181[.,]50/);
  expect(newest.words).toMatch(/181[.,]50/);
  expect(newest.words).not.toMatch(/121[.,]00/);
  await flowShots(page, 'INVOICE-F43-quote', async (shot) => {
    await expect(quoteLines(shot).first().locator('[data-testid=quote-sheet-emailed-action]')).toBeVisible();
  });
});

for (const [label, width, height] of [['390', 390, 844], ['768', 768, 1024], ['1280', 1280, 800]] as const) {
  test(`in Spanish each line and its button fit at ${label}px`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, { width, height }, '/invoice/quotes');
    await openQuote(page);
    const lines = quoteLines(page);
    await expect(lines.first()).toContainText('Enviado a reformas.lema@example.com');
    for (const index of [0, 1]) {
      const button = lines.nth(index).locator('[data-testid=quote-sheet-emailed-action]');
      await expect(button.locator('button')).toHaveAccessibleName('Descargar el PDF enviado');
      await button.scrollIntoViewIfNeeded();
      const box = (await button.boundingBox())!;
      const row = (await lines.nth(index).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height / 2).toBeGreaterThan(row.y);
      expect(box.y + box.height / 2).toBeLessThan(row.y + row.height);
    }
    await context.close();
  });
}
