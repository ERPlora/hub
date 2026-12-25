// The sheet of a quote in Chrome (apps/invoice/WORKBOOK.md): INVOICE-F34, «Send by email» proposes the email of the
// customer's card, and sending it passes the draft to pending (INVOICE-F37); INVOICE-F35, on an accepted quote, «Convert
// into invoice» opens the sheet of its invoice with what the quote says and the tax details of the card, all of it
// written there; a block or the footnote taken away there stays out; issuing it opens the invoice, which names the quote,
// and the quote then says «Invoiced» with its invoice; with the card taken away, the invoice goes to the customer written
// and to no card; a customer renamed on the quote keeps that name on the invoice. Invoicing a quote in parts is `invoice-quote-in-parts.spec.ts`. What the run makes is
// deleted: the quotes first, as they point at their invoices, then the invoices and the card.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { a4, cleanInvoices, convertQuote, deleteQuotes, flowShots, issueSheet, openDialog, readyToInvoice } from './invoice-helpers';
import { OWNER } from './saas-sign-in';
import { topbar } from './topbar';
import { stamp } from './sale-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Presupuesto acciones ${RUN}`;
const ADDRESS = 'reformas.lema@example.com';
const OTHER = `e2e Otra Empresa ${RUN}`;
const RENAMED = `${CUSTOMER} Interiorismo`;
const WORK = { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' };
const WRITTEN = {
  customer_contact: 'Luis Lema',
  notes: 'Materials not included.',
  blocks: [{ kind: 'text', title: 'Object', body: 'Kitchen renovation' }, { kind: 'lines' }, { kind: 'annex', title: 'Plans', body: 'Floor 1' }],
};
let draft: { id: string; number: string };
let quote: { id: string; number: string };
let second: { id: string; number: string };
let written: { id: string; number: string };
let renamed: { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const card = await createCard(context, { name: CUSTOMER, email: ADDRESS, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  const made = async (more: object = {}) => {
    const res = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', { customer_id: card.id, customer_name: CUSTOMER, lines: [WORK], ...more });
    expect(res.status, JSON.stringify(res.data)).toBe(201);
    return res.data;
  };
  const accepted = async (more: object = {}) => {
    const res = await made(more);
    expect((await api(context, A, 'POST', '/invoice/quotes/accept', { quote_id: res.id })).status).toBe(200);
    return res;
  };
  draft = await made();
  quote = await accepted();
  second = await accepted();
  written = await accepted(WRITTEN);
  renamed = await accepted({ customer_name: RENAMED });
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like '${CUSTOMER}%'`);
  cleanInvoices();
  cleanCards();
});

async function openQuote(page: Page, which: { id: string; number: string }): Promise<void> {
  await page.goto(`${A}/invoice/quotes/${which.id}`);
  // Its sheet while it is written, its A4 once answered: the bar names it either way.
  await expect(topbar(page).locator('ion-title')).toContainText(which.number);
  await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toBeVisible();
}

test('INVOICE-F34 and F37: a draft goes by email to a person of the business and becomes pending', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await openQuote(page, draft);
  const sheet = shown(page);
  await expect(sheet.locator('[data-testid=quote-sheet-status]')).toHaveText('Draft');
  await sheet.locator('[data-testid=quote-sheet-email]').click();
  const mail = openDialog(page, 'invoice-email');
  await expect(mail.locator('ion-select[data-testid=invoice-email-to]')).toHaveJSProperty('value', OWNER.email);
  await expect(mail).toContainText(`Quote ${draft.number} goes attached as a PDF to the person of the business you choose`);
  await mail.locator('[data-testid=invoice-email-submit]').click();
  await expect(mail).toBeHidden();
  await expect(sheet.locator('[data-testid=quote-sheet-status]')).toHaveText('Pending');
  await flowShots(page, 'INVOICE-F34', async (p) => {
    await expect(shown(p).locator('[data-testid=quote-sheet-status]')).toHaveText('Pending');
  });
});

test('INVOICE-F35: the accepted quote becomes its invoice, and then says «Invoiced» with it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await openQuote(page, quote);
  await convertQuote(page, 'B12345674', async (sheet) => {
    await expect(sheet.locator('[data-testid=invoice-recipient-address] input')).toHaveValue(/Calle Luna 3/);
    await expect(sheet.locator('[data-testid=customer-search-trigger]')).toContainText(CUSTOMER);
  });
  const invoice = shown(page);
  await expect(invoice.locator('[data-testid=invoice-document-quote-link]')).toHaveText(quote.number);
  const invoiceNumber = (await a4(page).locator('table.doc-grid tr').first().locator('.v').innerText()).trim();

  // Back on the quote: invoiced, with its invoice, and nothing more to convert.
  await invoice.locator('[data-testid=invoice-document-quote-link]').click();
  await page.waitForURL(new RegExp(`/invoice/quotes/${quote.id}$`));
  const back = shown(page);
  await expect(back.locator('[data-testid=quote-sheet-status]')).toHaveText('Invoiced');
  await expect(back.locator('[data-testid=quote-sheet-answered]')).toContainText(`Invoiced in ${invoiceNumber}`);
  await expect(back.locator('[data-testid=quote-sheet-convert]')).toHaveCount(0);
});

test('INVOICE-F35: with the card taken away, the invoice goes to the customer written and to no card', async ({ page }) => {
  await login(page, A, '/invoice/quotes');
  await openQuote(page, second);
  const id = await convertQuote(page, 'B12345674', async (sheet) => {
    await sheet.locator('[data-testid=customer-search-trigger]').click();
    const search = page.locator('ion-modal[data-testid=customer-search-modal]');
    await search.locator('[data-testid=customer-search-remove]').click();
    await expect(search).toBeHidden();
    await sheet.locator('[data-testid=invoice-recipient-name] input').fill(OTHER);
    await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('B76543214');
    await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Mar 2');
  });
  const invoice = await api<{ customer_id: string | null; customer_name: string; customer_tax_id: string }>(page.context(), A, 'GET', `/invoice/invoices/detail?invoice_id=${id}`);
  expect(invoice.data).toMatchObject({ customer_id: null, customer_name: OTHER, customer_tax_id: 'B76543214' });
});

test('INVOICE-F35: a customer renamed on the quote keeps that name on the sheet of its invoice and on the invoice', async ({ page }) => {
  await login(page, A, '/invoice/quotes');
  await openQuote(page, renamed);
  const id = await convertQuote(page, 'B12345674', async (sheet) => {
    await expect(sheet.locator('[data-testid=invoice-recipient-name] input')).toHaveValue(RENAMED);
    await expect(sheet.locator('[data-testid=invoice-recipient-address] input')).toHaveValue(/Calle Luna 3/);
  });
  const invoice = await api<{ customer_name: string; customer_tax_id: string }>(page.context(), A, 'GET', `/invoice/invoices/detail?invoice_id=${id}`);
  expect(invoice.data).toMatchObject({ customer_name: RENAMED, customer_tax_id: 'B12345674' });
});

test('INVOICE-F35: the sheet of the invoice opens with what the quote says, and a block or the footnote taken away there stays out', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await openQuote(page, written);
  await shown(page).locator('[data-testid=quote-sheet-convert]').click();
  await page.waitForURL(new RegExp(`/invoice/quotes/${written.id}/invoice$`));
  const sheet = shown(page);
  await expect(topbar(page).locator('ion-title')).toContainText(`Convert ${written.number} into an invoice`);
  await expect(sheet.locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue('B12345674');
  // Everything on it is written before it is issued, as on a blank one.
  await expect(sheet.locator('[data-testid=sheet-row-1-description]')).toHaveValue(WORK.description);
  await expect(sheet.locator('[data-testid=sheet-footnote]')).toHaveValue(WRITTEN.notes);
  await expect(sheet.locator('[data-testid=sheet-contact]')).toHaveValue('Luis Lema');
  await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText(/968[.,]00/);
  await flowShots(page, 'INVOICE-F35-sheet', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-sheet-paper]')).toBeVisible();
  });

  // Back as it opened returns to the quote without asking.
  await topbar(page).locator('[data-testid=topbar-back]').click();
  await page.waitForURL(new RegExp(`/invoice/quotes/${written.id}$`));
  await shown(page).locator('[data-testid=quote-sheet-convert]').click();
  await page.waitForURL(new RegExp(`/invoice/quotes/${written.id}/invoice$`));

  // The annex and the footnote are taken away with «⋮ › Remove»; the invoice carries the rest, and no footnote.
  const again = shown(page);
  await expect(again.locator('[data-testid=sheet-block-3-title]')).toHaveValue('Plans');
  await again.locator('[data-testid=sheet-block-3-more]').click();
  await page.locator('[data-testid=sheet-block-3-menu-remove]').last().click();
  await expect(again.locator('[data-testid=sheet-block-3]')).toHaveCount(0);
  await again.locator('[data-testid=sheet-block-footnote-more]').click();
  await page.locator('[data-testid=sheet-block-footnote-menu-remove]').last().click();
  await expect(again.locator('[data-testid=sheet-footnote]')).toHaveCount(0);
  const id = await issueSheet(page);
  const invoice = await api<{ notes: string; customer_contact: string; blocks: { kind: string; title?: string }[]; lines: { description: string }[]; quote: { number: string } }>(
    page.context(),
    A,
    'GET',
    `/invoice/invoices/detail?invoice_id=${id}`,
  );
  expect(invoice.data).toMatchObject({ notes: '', customer_contact: 'Luis Lema', quote: { number: written.number } });
  expect(invoice.data.blocks.map((block) => [block.kind, block.title])).toEqual([['text', 'Object'], ['lines', '']]);
  expect(invoice.data.lines.map((line) => line.description)).toEqual([WORK.description]);
  const read = await api<{ status: string }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${written.id}`);
  expect(read.data.status).toBe('invoiced');
});
