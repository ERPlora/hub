// A quote whose customer's card is no longer there, in Chrome (apps/invoice/WORKBOOK.md, INVOICE-F29 and INVOICE-F35):
// merged into another card, «Convert into invoice» brings the tax details of the card that stays and the invoice is
// issued to it; deleted, the sheet opens with the customer written, no card and no error, and what is typed is issued;
// a pending quote whose card was deleted keeps its changes. What the run makes is deleted: the quotes first, as they
// point at their invoices, then the invoices and the cards.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { cleanInvoices, convertQuote, deleteQuotes, flowShots, readyToInvoice } from './invoice-helpers';
import { relayPass } from './outbox-relay';
import { stamp } from './sale-helpers';

const RUN = stamp();
const STAYS = `e2e Reformas Lema SL ${RUN}`;
const DUPLICATE = `e2e Reformas Lema ${RUN}`;
const DELETED = `e2e Bodas Mar ${RUN}`;
const WORK = { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' };
type Made = { id: string; number: string };
let staysId: string;
let merged: Made;
let gone: Made;
let pending: Made;

async function post<T>(context: BrowserContext, path: string, body: object, status = 200): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, JSON.stringify(res.data)).toBe(status);
  return res.data;
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const stays = await createCard(context, { name: STAYS, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  const duplicate = await createCard(context, { name: DUPLICATE });
  const deleted = await createCard(context, { name: DELETED, tax_id: 'B76543214', address: 'Calle Mar 2' });
  const quoteTo = (card: { id: string }) => post<Made>(context, '/invoice/quotes', { customer_id: card.id, lines: [WORK] }, 201);
  staysId = stays.id;
  [merged, gone, pending] = [await quoteTo(duplicate), await quoteTo(deleted), await quoteTo(deleted)];
  await post(context, '/invoice/quotes/accept', { quote_id: merged.id });
  await post(context, '/invoice/quotes/accept', { quote_id: gone.id });
  await post(context, '/invoice/quotes/mark_sent', { quote_id: pending.id });
  await post(context, '/customer/customers/merge', { id: stays.id, absorbed_id: duplicate.id });
  await post(context, '/customer/customers/delete', { id: deleted.id });
  // What the worker does after a merge: the quote named as the duplicate takes the name of the card that stays.
  relayPass();
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like 'e2e % ${RUN}'`);
  cleanInvoices();
  cleanCards();
});

async function openQuote(page: Page, quote: Made): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await page.goto(`${A}/invoice/quotes/${quote.id}`);
  await expect(shown(page).locator('[data-testid=quote-sheet-status]')).toBeVisible();
}

const invoiceOf = async (page: Page, id: string) =>
  (await api<{ customer_id: string | null; customer_name: string; customer_tax_id: string }>(page.context(), A, 'GET', `/invoice/invoices/detail?invoice_id=${id}`)).data;

test('INVOICE-F35: the quote of a merged card is invoiced with the details of the card that stays', async ({ page }) => {
  await openQuote(page, merged);
  const id = await convertQuote(page, 'B12345674', async (sheet) => {
    await expect(sheet.locator('[data-testid=invoice-recipient-address] input')).toHaveValue(/Calle Luna 3/);
    await expect(page.locator('ion-toast')).toHaveCount(0);
    await flowShots(page, 'INVOICE-F35-merged-card', async (p) => {
      await expect(shown(p).locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue('B12345674');
    });
  });
  expect(await invoiceOf(page, id)).toMatchObject({ customer_id: staysId, customer_name: STAYS, customer_tax_id: 'B12345674' });
});

test('INVOICE-F35: the quote of a deleted card is invoiced to the customer written', async ({ page }) => {
  await openQuote(page, gone);
  const id = await convertQuote(page, '', async (sheet) => {
    await expect(sheet.locator('[data-testid=invoice-recipient-name] input')).toHaveValue(DELETED);
    await expect(page.locator('ion-toast')).toHaveCount(0);
    await flowShots(page, 'INVOICE-F35-deleted-card', async (p) => {
      await expect(shown(p).locator('[data-testid=invoice-recipient-name] input')).toHaveValue(DELETED);
    });
    await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('B76543214');
    await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Mar 2');
  });
  expect(await invoiceOf(page, id)).toMatchObject({ customer_id: null, customer_name: DELETED, customer_tax_id: 'B76543214' });
});

test('INVOICE-F29: a pending quote whose card was deleted keeps what is changed on it', async ({ page }) => {
  await openQuote(page, pending);
  const sheet = shown(page);
  await sheet.locator('[data-testid=sheet-row-1-description]').fill('Hours of work on site');
  await sheet.locator('[data-testid=quote-sheet-save]').click();
  await expect.poll(async () => {
    const saved = await api<{ customer_id: string | null; customer_name: string; lines: { description: string }[] }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${pending.id}`);
    return [saved.data.customer_id, saved.data.customer_name, saved.data.lines[0].description];
  }).toEqual([null, DELETED, 'Hours of work on site']);
});
