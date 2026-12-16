// INVOICE-F16 in Chrome: the figures over the Invoices list. Four invoices of the run's own customer, in a series of the
// run's own: one of yesterday that fell due yesterday, one not due yet and two paid, one of them of 1.234.567,89 €.
// Searched by that customer, the strip adds up what the list shows, every amount whole inside its card in every size;
// «Still to collect» and «Overdue» leave in the list what they add up and, tapped again, show them all; paid elsewhere,
// the overdue one leaves the figures by itself. What it creates is deleted.
import { expect, type Page, test } from '@playwright/test';

import { madridToday, shifted } from './assistant-setup';
import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, flowShots, issueByHand, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
const SERIES = `E2EF-${RUN}`.slice(0, 20);
const CUSTOMER = `e2e Cifras ${RUN}`;
const TODAY = madridToday(new Date());
const YESTERDAY = shifted(TODAY, -1);
const ROW = '[data-testid=invoice-list-row]';
/** 1.020.304,04 € before VAT: 1.234.567,89 € with it. */
const LARGE = 102030404;
let overdueId = '';

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const series = await api(context, A, 'POST', '/invoice/series', { code: SERIES, invoice_type: 'F1', year: Number(YESTERDAY.slice(0, 4)), name: 'e2e figures' });
  expect(series.status, JSON.stringify(series.data)).toBe(201);
  const invoice = { series_code: SERIES, customer_name: CUSTOMER, customer_tax_id: 'B12345674', customer_address: 'Calle Luna 3' };
  const line = (price: number) => ({ description: `e2e Course ${RUN}`, quantity: '1', unit_price: price, tax_rate: '21' });
  overdueId = (await issueByHand(context, { ...invoice, issue_date: YESTERDAY, due_date: YESTERDAY, lines: [line(1000)] })).id;
  await issueByHand(context, { ...invoice, issue_date: TODAY, due_date: shifted(TODAY, 30), lines: [line(10000)] });
  for (const price of [2000, LARGE]) {
    const paid = await issueByHand(context, { ...invoice, issue_date: TODAY, lines: [line(price)] });
    const marked = await api(context, A, 'POST', '/invoice/invoices/mark_paid', { invoice_id: paid.id });
    expect(marked.status, JSON.stringify(marked.data)).toBe(200);
  }
  await context.close();
});

test.afterAll(() => cleanInvoices());

const KEYS = ['invoiced', 'pending', 'overdue'];
const figure = (page: Page, key: string) => shown(page).locator(`[data-testid=invoice-list-figures-${key}]`);
const value = (page: Page, key: string) => figure(page, key).locator('.ep-stat-card__value');

/** Every figure's text lies whole inside its card, measured on its letters once the page has settled in its size. */
async function figuresFit(page: Page): Promise<void> {
  for (const key of KEYS) {
    const inside = () =>
      value(page, key).evaluate((element) => {
        const text = document.createRange();
        text.selectNodeContents(element);
        const letters = text.getBoundingClientRect();
        const card = element.closest('.ep-stat-card')!.getBoundingClientRect();
        return letters.left >= card.left && letters.right <= card.right;
      });
    await expect.poll(inside, { message: `${key} at ${page.viewportSize()?.width} px` }).toBe(true);
  }
}

test('INVOICE-F16: the figures over the list add up what it shows, whole in every size, and filter it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, `/invoice/invoices?search=${encodeURIComponent(CUSTOMER)}`);
  await expect(shown(page).locator(ROW)).toHaveCount(4);
  // 12.10 + 121.00 + 24.20 + 1,234,567.89 invoiced; the paid ones are not to be collected; only yesterday's is overdue.
  await expect(value(page, 'invoiced')).toHaveText('€1,234,725.19');
  await expect(value(page, 'pending')).toHaveText('€133.10');
  await expect(value(page, 'overdue')).toHaveText('€12.10');
  await expect(figure(page, 'overdue').locator('.ep-stat-card__note')).toHaveText('1 invoice');
  await expect(figure(page, 'invoiced')).toHaveAttribute('aria-pressed', 'true');
  await figuresFit(page);
  await flowShots(page, 'INVOICE-F16-figures', async (p) => {
    await expect(value(p, 'invoiced')).toHaveText('€1,234,725.19');
    await figuresFit(p);
  });
  for (const width of [375, 390]) {
    await page.setViewportSize({ width, height: 667 });
    await figuresFit(page);
  }
  await capture(page, 'APP-INVOICE-INVOICE-F16-figures-375');
  await page.setViewportSize({ width: 1440, height: 900 });

  await figure(page, 'pending').click();
  await expect(figure(page, 'pending')).toHaveAttribute('aria-pressed', 'true');
  await expect(shown(page).locator(ROW)).toHaveCount(2);
  await expect(page).toHaveURL(/[?&]status=pending/);
  await figure(page, 'pending').click();
  await expect(shown(page).locator(ROW)).toHaveCount(4);

  await figure(page, 'overdue').click();
  await expect(figure(page, 'overdue')).toHaveAttribute('aria-pressed', 'true');
  await expect(figure(page, 'invoiced')).toHaveAttribute('aria-pressed', 'false');
  await expect(shown(page).locator(ROW)).toHaveCount(1);
  await expect(page).toHaveURL(/[?&]status=overdue/);
  // The status is what the strip picks: its figures stay those of the whole search.
  await expect(value(page, 'invoiced')).toHaveText('€1,234,725.19');
  await flowShots(page, 'INVOICE-F16-figures-overdue', async (p) => {
    await expect(shown(p).locator(ROW)).toHaveCount(1);
  });

  await figure(page, 'overdue').click();
  await expect(shown(page).locator(ROW)).toHaveCount(4);
  await expect(figure(page, 'invoiced')).toHaveAttribute('aria-pressed', 'true');

  // Paid elsewhere, the overdue one leaves the figures by itself.
  const marked = await api(page.context(), A, 'POST', '/invoice/invoices/mark_paid', { invoice_id: overdueId });
  expect(marked.status, JSON.stringify(marked.data)).toBe(200);
  await expect(value(page, 'overdue')).toHaveText('€0.00');
  await expect(value(page, 'pending')).toHaveText('€121.00');
});
