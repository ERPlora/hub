// The answer of a write that issues an invoice is lost on its way in Chrome: the server issues it and the connection is
// cut before the browser gets the answer. The screen says that it could not be confirmed, the same button is pressed again
// and there is one invoice, not two: written by hand (INVOICE-F03), of part of a quote (INVOICE-F35) and of a new sales
// order (SALES_ORDER-F06); and one quote (INVOICE-F36). A sheet changed before trying again issues nothing and names the invoice already issued.
// flow: INVOICE-F03 INVOICE-F35 INVOICE-F36 SALES_ORDER-F06
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, fillCompanyInvoice, issuedIds, issueSheet, newQuoteSheet, openManualInvoice, readyToInvoice } from './invoice-helpers';
import { login, signedInSpanish } from './login';
import { loseTheAnswer } from './lost-answer';
import { horizontalOverflow, shown, FLEET_SIZES } from './page-on-view';
import { stamp } from './sale-helpers';
import { cleanSalesOrders, hook, orderPanel, shopFor } from './sales-order-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const UNKNOWN = 'We couldn’t confirm whether the invoice was issued';
const INVOICE_NOTICE = [UNKNOWN, 'Retry won’t issue it twice.'];

type Issued = { id: string; number: string };

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like 'e2e%${RUN}'`);
  cleanSalesOrders();
  cleanInvoices();
});

async function invoicesOf(context: BrowserContext, customer: string): Promise<Issued[]> {
  const listed = await api<{ rows: Issued[] }>(context, A, 'GET', `/invoice/invoices?search=${encodeURIComponent(customer)}`);
  expect(listed.status, JSON.stringify(listed.data)).toBe(200);
  for (const row of listed.data.rows) issuedIds.add(row.id);
  return listed.data.rows;
}

/** The notice over the sheet (`testid`), seen whole in the three sizes. */
async function noticeInThreeSizes(page: Page, testid: string, words: string[], name: string): Promise<void> {
  const notice = shown(page).locator(`[data-testid=${testid}-failure]`);
  for (const said of [...words, 'Your changes are still on the sheet.']) await expect(notice).toContainText(said);
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await notice.scrollIntoViewIfNeeded();
    await expect(notice.locator(`[data-testid=${testid}-retry]`)).toBeInViewport();
    expect(await horizontalOverflow(page), `${size.width}x${size.height}`).toBeLessThanOrEqual(0);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** A manual invoice for `customer` issued from its sheet, whose answer is lost. */
async function issuedUnheard(page: Page, customer: string) {
  const sheet = await openManualInvoice(page);
  await fillCompanyInvoice(sheet, customer, `e2e Retouching ${RUN}`);
  const said = await loseTheAnswer(page, '/invoice/invoices');
  await sheet.locator('[data-testid=invoice-sheet-issue]').click();
  await expect(sheet.locator('[data-testid=invoice-sheet-failure]')).toContainText(UNKNOWN);
  return { sheet, said };
}

test('INVOICE-F03: «Retry» after a lost answer opens the invoice already issued', async ({ page, context }) => {
  const customer = `e2e Corte ${RUN}`;
  const { sheet, said } = await issuedUnheard(page, customer);
  await noticeInThreeSizes(page, 'invoice-sheet', INVOICE_NOTICE, 'invoice-lost-answer');
  expect(said().status).toBe(201);

  await sheet.locator('[data-testid=invoice-sheet-retry]').click();
  const first = said().body as Issued;
  await page.waitForURL(new RegExp(`/invoice/invoices/${first.id}$`));
  await expect(toastSaying(page, `Invoice ${first.number} issued`)).toBeVisible();
  expect((await invoicesOf(context, customer)).map((row) => row.number)).toEqual([first.number]);
});

test('INVOICE-F03: a sheet changed after a lost answer names the invoice already issued before issuing another', async ({ page, context }) => {
  const customer = `e2e Cambio ${RUN}`;
  const { sheet, said } = await issuedUnheard(page, customer);
  const notice = sheet.locator('[data-testid=invoice-sheet-failure]');

  await sheet.locator('[data-testid=sheet-row-1-price]').fill('120');
  await afterADoubleTap(page);
  await sheet.locator('[data-testid=invoice-sheet-issue]').click();
  const first = said().body as Issued;
  await expect(notice).toContainText(`Invoice ${first.number} was already issued, as it was before your latest changes.`);
  expect(await invoicesOf(context, customer)).toHaveLength(1);

  await afterADoubleTap(page);
  await issueSheet(page);
  expect(await invoicesOf(context, customer)).toHaveLength(2);
});

test('INVOICE-F35: «Retry» after a lost answer does not invoice that part of the quote twice', async ({ page, context }) => {
  const customer = `e2e Presupuesto ${RUN}`;
  await login(page, A, '/invoice/quotes');
  const lines = [{ description: 'e2e Hours', quantity: '20', unit_price: 4000, tax_rate: '21' }];
  const quote = await api<Issued>(context, A, 'POST', '/invoice/quotes', { customer_name: customer, lines });
  expect(quote.status, JSON.stringify(quote.data)).toBe(201);
  expect((await api(context, A, 'POST', '/invoice/quotes/accept', { quote_id: quote.data.id })).status).toBe(200);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${A}/invoice/quotes/${quote.data.id}/invoice`);
  const sheet = shown(page);
  await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('B12345674');
  await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Luna 3');
  await sheet.locator('[data-testid=sheet-row-1-qty]').fill('8');
  const said = await loseTheAnswer(page, '/invoice/quotes/convert');
  await sheet.locator('[data-testid=invoice-sheet-issue]').click();
  await noticeInThreeSizes(page, 'invoice-sheet', INVOICE_NOTICE, 'invoice-quote-lost-answer');
  expect(said().status).toBe(200);

  await sheet.locator('[data-testid=invoice-sheet-retry]').click();
  await page.waitForURL(/\/invoice\/invoices\/[0-9a-f-]{36}$/);
  const [only, ...others] = await invoicesOf(context, customer);
  expect(others).toEqual([]);
  expect(page.url()).toContain(only.id);
});

test('INVOICE-F36: «Retry» after a lost answer opens the new quote already saved', async ({ page, context }) => {
  const customer = `e2e Hoja ${RUN}`;
  const sheet = await newQuoteSheet(page, { width: 1440, height: 900 });
  await sheet.locator('[data-testid=sheet-customer-name]').fill(customer);
  await sheet.locator('[data-testid=sheet-row-1-description]').fill('e2e Hours');
  await sheet.locator('[data-testid=sheet-row-1-price]').fill('40');
  await sheet.locator('[data-testid=sheet-row-1-rate]').fill('21');
  const said = await loseTheAnswer(page, '/invoice/quotes');
  await sheet.locator('[data-testid=quote-sheet-save]').click();
  await noticeInThreeSizes(page, 'quote-sheet', ['We couldn’t confirm whether the quote was saved', 'Retry won’t save it twice.'], 'quote-lost-answer');

  await sheet.locator('[data-testid=quote-sheet-retry]').click();
  const first = said().body as Issued;
  await page.waitForURL(new RegExp(`/invoice/quotes/${first.id}$`));
  await expect(toastSaying(page, `Quote ${first.number} created`)).toBeVisible();
  const listed = await api<{ rows: Issued[] }>(context, A, 'GET', `/invoice/quotes?search=${encodeURIComponent(customer)}`);
  expect(listed.data.rows.map((row) => row.number)).toEqual([first.number]);
});

test('SALES_ORDER-F06: a new order whose answer was lost is delivered and invoiced once', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/sales_order/orders');
  try {
    const shop = await shopFor(context, `${RUN}-lost`);
    await page.goto(`${A}/sales_order/new`);
    await hook(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
    await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name }).click();
    await hook(page, 'sales-order-see-catalog').click();
    await hook(page, `sales-order-product-${shop.beer.id}-quantity-plus`).click();
    await hook(await orderPanel(page), 'sales-order-deliver').click();

    const said = await loseTheAnswer(page, '/sales_order/orders/deliver');
    const window = page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');
    const issue = window.locator('[data-testid=sales-order-deliver-modal-submit]');
    await window.getByRole('button', { name: 'Efectivo' }).click();
    await issue.click();
    await expect(window).toContainText('No hemos podido confirmar si la factura se emitió. Si vuelves a pulsar Emitir factura no se duplicará.');
    expect(said().status).toBe(200);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await expect(issue).toBeInViewport();
      await capture(page, `sales-order-lost-answer-${size.width}x${size.height}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await issue.click();
    const { invoice_number: number } = said().body as { invoice_number: string };
    await expect(toastSaying(page, `Factura ${number} emitida`)).toBeVisible();
    expect((await invoicesOf(context, shop.bar.name)).map((row) => row.number)).toEqual([number]);
  } finally {
    await context.close();
  }
});
