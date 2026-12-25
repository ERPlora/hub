// A sheet left open from one day to the next, in Chrome: the browser's clock starts a day behind the server's and then
// catches up with the page still open, as on a device left on at closing time. The invoice (INVOICE-F03) and the quote
// (INVOICE-F36) move on to the new day and come out with the date they show, and the order (SALES_ORDER-F04) offers the
// weekday after the new day. What the run creates is deleted.
// flow: INVOICE-F03 INVOICE-F36 SALES_ORDER-F04
import { expect, type Page, test } from '@playwright/test';

import { madridToday, shifted } from './assistant-setup';
import { capture } from './captures';
import { dayAsShown } from './date-time-fields';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, fillCompanyInvoice, type InvoiceOut, invoiceOf, issueSheet, newQuoteSheet, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { cleanSalesOrders, hook, orderPanel, type Shop, shopFor } from './sales-order-helpers';
import { A } from './stack';

const RUN = stamp();
const DAY = 24 * 60 * 60_000;
const NOW = new Date();
const TODAY = madridToday(NOW);
const YESTERDAY = shifted(TODAY, -1);
let shop: Shop;
let zone = '';

test.beforeAll(async ({ browser }) => {
  zone = psql("select timezone from base_hub where slug = 'a'");
  psql("update base_hub set timezone = 'Europe/Madrid' where slug = 'a'");
  const context = await readyToInvoice(browser);
  shop = await shopFor(context, RUN);
  await context.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like 'e2e Noche ${RUN}%'`);
  cleanSalesOrders();
  cleanInvoices();
  psql(`update base_hub set timezone = '${zone}' where slug = 'a'`);
});

/** The page's clock, a day behind the server's. */
const aDayBehind = (page: Page) => page.clock.install({ time: new Date(NOW.getTime() - DAY) });
/** The night goes by with the page open. */
const overnight = (page: Page) => page.clock.fastForward(DAY);

/** The weekday after `day`, when an order is delivered unless another day is chosen. */
function weekdayAfter(day: string): string {
  let next = shifted(day, 1);
  while ([0, 6].includes(new Date(`${next}T12:00:00Z`).getUTCDay())) next = shifted(next, 1);
  return next;
}

for (const size of FLEET_SIZES) {
  test(`INVOICE-F03 at ${size.width}: an invoice left open overnight is issued with the date it shows (hub#4310)`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await aDayBehind(page);
    await login(page, A, '/invoice/invoices/new');
    const sheet = shown(page);
    await fillCompanyInvoice(sheet, `e2e Noche ${RUN}`, `e2e Consulting ${RUN}`);
    const date = sheet.locator('[data-testid=invoice-sheet-issue-date] input');
    await expect(date).toHaveValue(dayAsShown(YESTERDAY));
    await overnight(page);
    await expect(date).toHaveValue(dayAsShown(TODAY));
    await capture(page, `invoice-sheet-overnight-${size.width}`);
    const id = await issueSheet(page);
    const issued: InvoiceOut & { issue_date?: string } = await invoiceOf(page.context(), id);
    expect(issued.issue_date).toBe(TODAY);
  });

  test(`INVOICE-F36 at ${size.width}: a quote left open overnight is saved with the date it shows (hub#4310)`, async ({ page }) => {
    await aDayBehind(page);
    const sheet = await newQuoteSheet(page, size);
    const customer = `e2e Noche ${RUN} ${size.width}`;
    await sheet.locator('[data-testid=sheet-customer-name]').fill(customer);
    await sheet.locator('[data-testid=sheet-row-1-description]').fill(`e2e Consulting ${RUN}`);
    await sheet.locator('[data-testid=sheet-row-1-price]').fill('100');
    const date = sheet.locator('[data-testid=sheet-date] input');
    await expect(date).toHaveValue(dayAsShown(YESTERDAY));
    await overnight(page);
    await expect(date).toHaveValue(dayAsShown(TODAY));
    await capture(page, `quote-sheet-overnight-${size.width}`);
    await sheet.locator('[data-testid=quote-sheet-save]').click();
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
    const saved = await api<{ date: string }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${page.url().split('/').at(-1)}`);
    expect(saved.data.date, JSON.stringify(saved)).toBe(TODAY);
  });

  test(`SALES_ORDER-F04 at ${size.width}: an order left open overnight is delivered the weekday after the new day (hub#4310)`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await aDayBehind(page);
    await login(page, A, '/sales_order/new');
    await hook(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
    await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name }).click();
    await hook(page, 'sales-order-see-catalog').click();
    await hook(page, `sales-order-product-${shop.beer.id}-quantity-plus`).click();
    const panel = await orderPanel(page);
    const delivery = hook(panel, 'sales-order-delivery').locator('input');
    await expect(delivery).toHaveValue(dayAsShown(weekdayAfter(YESTERDAY)));
    await overnight(page);
    await expect(delivery).toHaveValue(dayAsShown(weekdayAfter(TODAY)));
    await capture(page, `sales-order-overnight-${size.width}`);
  });
}
