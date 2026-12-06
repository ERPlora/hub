// flow: the format of amounts in Sales, Invoices and VeriFactu — a sale of four digits (1.234,56 €,
// VAT included) charged by card, as the owner reads it in Spanish: its row in Sales, its ticket in Invoices and
// its record in VeriFactu say «1.234,56 €» with the thousands grouped, never «1234,56 €» (Spanish CLDR only
// groups from five digits on; every other screen of the Hub groups from four), at 390, 834 and 1440.
// What this file creates is deleted after it (`cleanSales()` takes the ticket and its record with the sale).
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct } from './inventory-helpers';
import { ensureIssuer, snapshotSeries } from './invoice-helpers';
import { openedRow } from './opened-row';
import { chargeByApi, cleanSales, stamp } from './sale-helpers';

const KEY = 'FIX-HUB-MONEY-4-DIGITS-UNGROUPED-SALE-INVOICE-VERIFACTU';
const SKU = `E2E-MNY-${stamp()}`;
const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
];
/** «1.234,56 €» as Intl paints it in Spanish (a no-break space before «€»). */
const GROUPED = /1\.234,56\s€/;
const UNGROUPED = /1234,56/;

let saleNumber = '';
let saleId = '';
let ticketNumber = '';
let ticketId = '';
let recordId = '';

test.beforeAll(async ({ browser }) => {
  // The till issues a ticket (F2) for a card charge when the hub has an issuer, and VeriFactu seals its record.
  snapshotSeries();
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/sales');
  await ensureIssuer(context);
  await createProduct(context, { name: 'E2E Thousands', sku: SKU, price: 123456, tax_category_key: 'product.generic' });
  const sale = await chargeByApi(context, { lines: [{ product: SKU }], payments: [{ method: 'card' }] });
  expect(sale.total).toBe(123456);
  saleNumber = sale.number;
  saleId = sale.id;
  [ticketId, ticketNumber] = psql(`select id || '|' || number from invoice_invoice where source_sale_id = '${sale.id}' and source_type = 'sale'`).split('|');
  expect(ticketNumber, 'the till issued its ticket').toBeTruthy();
  recordId = psql(`select r.id from verifactu_record r where r.invoice_id = '${ticketId}'`);
  expect(recordId, 'VeriFactu sealed its record').not.toBe('');
  await context.close();
});

test.afterAll(() => {
  try {
    cleanSales();
  } finally {
    cleanInventory();
  }
});

/** The owner on `a` in Spanish: the Hub's language cookie, as the sign-in sets it from the account. */
async function spanishOwner(browser: Browser, viewport: { width: number; height: number }): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'es-ES' });
  const page = await context.newPage();
  await login(page, A, '/sale/sales');
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await page.goto(`${A}/sale/sales`);
  await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
  // The owner's Spanish session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
  if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  return { context, page };
}

/** The row `id` of the list `table`, and under it where the total does not fit, paints the total grouped. */
async function groupedIn(page: Page, table: string, id: string): Promise<void> {
  const row = shown(page).locator(`[data-testid=${table}-row][data-id="${id}"]`);
  await expect(row).toBeVisible();
  const opened = await openedRow(page, row);
  await expect(opened.getByText(GROUPED).first()).toBeVisible();
  await expect(opened.getByText(UNGROUPED)).toHaveCount(0);
}

for (const size of SIZES) {
  test(`Sales, Invoices and VeriFactu paint a four-digit amount with its thousands grouped at ${size.label}`, async ({ browser }) => {
    const { context, page } = await spanishOwner(browser, { width: size.width, height: size.height });
    try {
      // Sales: the sale's row, found by its number.
      await shown(page).locator('[data-testid=sales-table-search] input').fill(saleNumber);
      await groupedIn(page, 'sales-table', saleId);
      await page.screenshot({ path: shot(`${KEY}-${size.label}`) });

      // Invoices: the ticket the till issued for it.
      await page.goto(`${A}/invoice/invoices`);
      await shown(page).locator('[data-testid=invoice-list-search] input').fill(ticketNumber);
      await groupedIn(page, 'invoice-list', ticketId);
      await page.screenshot({ path: shot(`${KEY}-invoice-${size.label}`) });

      // VeriFactu: the record sealed with that ticket.
      await page.goto(`${A}/verifactu/records`);
      await shown(page).locator('[data-testid=verifactu-records-search] input').fill(ticketNumber);
      await groupedIn(page, 'verifactu-records', recordId);
      await page.screenshot({ path: shot(`${KEY}-verifactu-${size.label}`) });
    } finally {
      await context.close();
    }
  });
}
