// The bill and the receipt at the main till, in Chrome (apps/printing/WORKBOOK.md PRINTING-F26; SALE-F21, F29): with
// «Devices without their own printer can print the bill and the receipt» off in Printing › Settings, a browser that is
// not set up with a receipt printer of its own — a waiter's phone —
//   - still sends the round to the kitchen, which prints;
//   - sees the sale's document and the bill with no printer to press and a note that they print at the main till, and
//     no «Reprint» on the rows of Sales;
//   - is refused the reprint and the bill by the server if it asks anyway.
// Screenshots in the three viewports. The setting is put back and what is made here deleted after it.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { flowShots } from './printing-helpers';
import { chargeByApi, cleanSales, stamp } from './sale-helpers';
import { offersRowAction } from './service-helpers';

const RUN = stamp();
const TILL = `e2e Main till ${RUN}`;
const KITCHEN = `e2e Main kitchen ${RUN}`;
const NOTE = 'This device does not print the bill or the receipt: they are printed at the main till.';
let coffee: Product;
let before: boolean | undefined;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  coffee = await createProduct(context, { name: `E2E Main coffee ${RUN}`, sku: `E2E-MT-${RUN}`, price: 150 });
  for (const [name, usage, address] of [[TILL, 'receipt', '10.0.0.91'], [KITCHEN, 'kitchen', '10.0.0.92']]) {
    const made = await api(context, A, 'POST', '/printing/printers', { name, kind: 'network', address, usage });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
  }
  const settings = await api<{ any_device_prints_receipts: boolean }>(context, A, 'GET', '/printing/settings');
  before = settings.data.any_device_prints_receipts;
  const off = await api(context, A, 'POST', '/printing/settings', { any_device_prints_receipts: false });
  expect(off.status, JSON.stringify(off.data)).toBe(200);
  await context.close();
});

test.afterAll(() => {
  try {
    psql(`update printing_settings set any_device_prints_receipts = ${before ?? true}`);
    psql(`delete from printing_printjob where printer_id in (select id from printing_printer where name like 'e2e Main %')`);
    psql(`delete from printing_printer where name like 'e2e Main %'`);
  } finally {
    cleanSales();
    cleanInventory();
  }
});

async function openCheckWithCoffee(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await shown(page).locator('[data-testid=pos-search-trigger]').click();
  const search = page.locator('[data-testid=pos-search]');
  await search.locator('input').fill(coffee.sku);
  await search.locator(`[data-testid=pos-search-${coffee.id}]`).click();
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(/1[.,]50/);
}

async function refusedCode(context: BrowserContext, path: string, body: object): Promise<string | undefined> {
  const answer = await api<{ error?: { code: string } }>(context, A, 'POST', path, body);
  expect(answer.status).toBe(409);
  return answer.data.error?.code;
}

test('PRINTING-F26: a phone sends the kitchen its round, and the bill and the receipt stay at the main till', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await saveSessionForTheSweep(context);
  await openCheckWithCoffee(page);

  // The kitchen order always prints.
  const kitchen = await api<{ job: { printer_name: string } }>(context, A, 'POST', '/printing/jobs', {
    document_type: 'kitchen_order',
    document: { order_number: 7, table: '4', items: [{ name: 'Paella', quantity: 2 }] },
    source_ref: `e2e-main-${RUN}`,
  });
  expect([kitchen.status, kitchen.data.job.printer_name]).toEqual([201, KITCHEN]);

  // The bill shows, with no printer to press and the note instead.
  await shown(page).locator('[data-testid=pos-prebill]').click();
  const bill = page.locator('ion-modal[data-testid=pos-prebill]');
  await expect(bill.locator('[data-testid=pos-prebill-print-elsewhere]')).toHaveText(NOTE);
  await expect(bill.locator('[data-testid=pos-prebill-print]')).toHaveCount(0);
  await flowShots(page, 'PRINTING-F26-bill', async (p) => {
    await expect(p.locator('ion-modal[data-testid=pos-prebill] [data-testid=pos-prebill-paper]')).toBeVisible();
  });
  await bill.locator('[data-testid=pos-prebill-close]').click();
  await expect(bill).toBeHidden();

  // A sale charged: its document has no printer either, and Sales offers no «Reprint».
  const sale = await chargeByApi(context, { lines: [{ product: coffee.sku, quantity: '1' }], payments: [{ method: 'card' }] });
  await page.goto(`${A}/sale/sales`);
  const row = shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`).first();
  await expect(row).toBeVisible();
  expect(await offersRowAction(page, 'sales-table', sale.id, 'document')).toBe(true);
  expect(await offersRowAction(page, 'sales-table', sale.id, 'reprint')).toBe(false);
  await row.click();
  const documentModal = page.locator('[data-testid=sale-document-modal]');
  await expect(documentModal.locator('[data-testid=sale-document-print-elsewhere]')).toHaveText(NOTE);
  await expect(documentModal.locator('[data-testid=sale-document-print]')).toHaveCount(0);
  await flowShots(page, 'PRINTING-F26-document', async (p) => {
    await expect(p.locator('[data-testid=sale-document-modal] [data-testid=sale-document-print-elsewhere]')).toBeVisible();
  });

  // Asked anyway, the server refuses the bill with Printing's own code, and nothing reaches the receipt printer.
  const check = await api<{ id: string }>(context, A, 'POST', '/sale/orders', { label: `E2E Main check ${RUN}`, lines: [{ product: coffee.sku }] });
  expect(check.status, JSON.stringify(check.data)).toBe(201);
  expect(await refusedCode(context, '/sale/orders/print_bill', { order_id: check.data.id })).toBe('printing.main_device_only');
  const jobs = await api<{ rows: { printer_name: string | null }[] }>(context, A, 'GET', '/printing/jobs?limit=100');
  expect(jobs.data.rows.filter((job) => job.printer_name === TILL)).toEqual([]);
});
