// A record of Invoicing opens at an address of its own. A numbering series opens in a window over Series
// (`open=<id>&modal=record`, kept by the list's DataTable): at 390, 834 and 1440 it comes back after a reload, opens
// from its link in a new tab, closes with its own button and with Back, and copies its link with «Copy link». An issued
// invoice and a saved quote are their own page: each copies its link from its top bar and opens from it in a new tab.
// What this file creates is deleted after it, and the hub's numbering is left as found.
// flow: INVOICE-F13
// flow: INVOICE-F17
// flow: INVOICE-F31
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, issueManualInvoice, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { allowsTheClipboard, copiesItsLink, holds, modal, newTab, opensInItsWindow, rowOf } from './record-address-helpers';
import { stamp } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
const CODE = `E2E${RUN}`.slice(0, 20);
const CUSTOMER = `e2e Presupuesto RecG ${RUN}`;

allowsTheClipboard();

test.beforeAll(async ({ browser }) => {
  const ready = await readyToInvoice(browser);
  await ready.close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
});

test('INVOICE-F13: a series opens in its window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/invoice/series');
  const year = (await api<{ fiscal_year: number }>(context, A, 'GET', '/invoice/numbering/status')).data.fiscal_year;
  const made = await api<{ id: string; code: string }>(context, A, 'POST', '/invoice/series', { code: CODE, invoice_type: 'F1', year });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  const window = modal('invoice-series-form');
  await opensInItsWindow(page, context, {
    list: `${A}/invoice/series?search=${made.data.code}`,
    id: made.data.id,
    row: rowOf('invoice-series', made.data.id),
    window,
    shows: (tab) => holds(window(tab), 'invoice-series-code', made.data.code),
    copy: 'invoice-series-form-copy-link',
    close: 'invoice-series-form-close',
    shot: 'series',
  });
});

/** A record that is its own page: opened from its row, it copies its link from the bar, and the link opens it in a new
 *  tab, at each size. */
async function copiesItsPage(
  page: Page,
  context: BrowserContext,
  record: { list: string; row: (tab: Page) => Locator; path: string; shows: (tab: Page) => Locator; copy: string; shot: string },
): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(record.list);
    await record.row(page).click();
    await expect(page).toHaveURL(new RegExp(`${record.path}$`));
    await expect(record.shows(page)).toBeVisible();
    await capture(page, `RECORD-ADDRESS-${record.shot}-${size.label}`);
    await copiesItsLink(page, record.copy);

    const shared = await newTab(context, page.url(), size);
    await expect(record.shows(shared)).toBeVisible();
    await shared.close();
  }
}

test("INVOICE-F17: an invoice's page copies its own link from its top bar, and the link opens it in a new tab", async ({ page, context }) => {
  await login(page, A, '/invoice/invoices');
  const invoice = await issueManualInvoice(context);
  await copiesItsPage(page, context, {
    list: `${A}/invoice/invoices?search=${encodeURIComponent(invoice.number)}`,
    row: rowOf('invoice-list', invoice.id),
    path: `/invoice/invoices/${invoice.id}`,
    shows: (tab) => shown(tab).locator('[data-testid=invoice-document-status]'),
    copy: 'invoice-document-copy-link',
    shot: 'invoice',
  });
});

test("INVOICE-F31: a quote's sheet copies its own link from its top bar, and the link opens it in a new tab", async ({ page, context }) => {
  await login(page, A, '/invoice/quotes');
  const work = { description: 'e2e Consulting', quantity: '2', unit_price: 4000, tax_rate: '21' };
  const made = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', { customer_name: CUSTOMER, lines: [work] });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  await copiesItsPage(page, context, {
    list: `${A}/invoice/quotes?search=${encodeURIComponent(made.data.number)}`,
    row: rowOf('quote-list', made.data.id),
    path: `/invoice/quotes/${made.data.id}`,
    shows: (tab) => shown(tab).locator('[data-testid=sheet-number]', { hasText: made.data.number }),
    copy: 'quote-sheet-copy-link',
    shot: 'quote',
  });
});
