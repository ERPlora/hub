// Sales and Invoicing ask Printing for their paper, in Chrome (apps/printing/WORKBOOK.md PRINTING-F07, F08, F09,
// F13; SALE-F01, F21, F29; INVOICE-F18): with a receipt printer and a system printer in the business,
//   - the till's charge in cash puts its receipt in the receipt printer's queue with the order to open the
//     drawer (a card charge, without it), and says it waits there, as no device prints that printer in this run;
//     «Print» on the sale's document queues a copy;
//   - «Reprint» on a row of Sales queues a copy of that sale's receipt;
//   - «Print bill» of an open check queues the bill;
//   - «Print / PDF» of an invoice queues its A4 page for the system printer and says it waits there while no device
//     prints that printer, and where it went once one does.
// Screenshots of each flow in the three viewports. What is made here is deleted, and the settings put back,
// after it.
import { randomUUID } from 'node:crypto';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { a4, cleanInvoices, ensureIssuer, issueByHand, openInvoice, snapshotSeries } from './invoice-helpers';
import { fleetShots, flowShots, forgetDevices, printerJobs, setUpFromItself, waitsIn } from './printing-helpers';
import { chargeByApi, cleanSales, drawerOff, newestSaleOf, restoreDrawer, stamp } from './sale-helpers';
import { rowAction } from './service-helpers';
import { dismissToasts, toastSaying } from './toast-helpers';
import { pressBarAction } from './topbar';

const RUN = stamp();
const TILL = `e2e Till ${RUN}`;
const OFFICE = `e2e Office ${RUN}`;
/** No device prints the till's printer in this run: each paper waits in its queue, and the till says so. */
const WAITS = waitsIn(TILL);
/** The device set up next to the office's printer once its first page waited. */
const OFFICE_DEVICE = randomUUID();
let coffee: Product;
let methods: Record<string, string>;
let till: string;
let office: string;
let settingsBefore: { open_drawer_on_sale: boolean; print_receipt_on_sale: boolean } | undefined;

interface Job {
  id: string;
  kind: string;
  document_type: string;
  reference: string;
  format: string;
  printer_name: string | null;
  open_drawer: boolean;
  source_app: string;
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  snapshotSeries();
  await ensureIssuer(context);
  coffee = await createProduct(context, { name: `E2E Coffee ${RUN}`, sku: `E2E-PRS-${RUN}`, price: 150 });
  const list = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  methods = Object.fromEntries(list.data.rows.map((row) => [row.type, row.id]));
  await drawerOff(context);
  const settings = await api<{ open_drawer_on_sale: boolean; print_receipt_on_sale: boolean }>(context, A, 'GET', '/printing/settings');
  expect(settings.status).toBe(200);
  settingsBefore = settings.data;
  const on = await api(context, A, 'POST', '/printing/settings', { open_drawer_on_sale: true, print_receipt_on_sale: true });
  expect(on.status, JSON.stringify(on.data)).toBe(200);
  const receipt = await api<{ id: string }>(context, A, 'POST', '/printing/printers', { name: TILL, kind: 'network', address: '10.0.0.88', usage: 'receipt' });
  expect(receipt.status, JSON.stringify(receipt.data)).toBe(201);
  till = receipt.data.id;
  const system = await api<{ id: string }>(context, A, 'POST', '/printing/printers', { name: OFFICE, kind: 'system', usage: 'receipt' });
  expect(system.status, JSON.stringify(system.data)).toBe(201);
  office = system.data.id;
  await context.close();
});

test.afterAll(() => {
  try {
    psql(`delete from printing_printjob where printer_id in (select id from printing_printer where name like 'e2e %')`);
    forgetDevices('e2e %', { ids: [OFFICE_DEVICE] });
    if (settingsBefore) {
      psql(
        `update printing_settings set open_drawer_on_sale = ${settingsBefore.open_drawer_on_sale}, ` +
          `print_receipt_on_sale = ${settingsBefore.print_receipt_on_sale}`,
      );
    }
    for (const column of ['receipt_printer_id', 'kitchen_printer_id', 'bar_printer_id', 'label_printer_id']) {
      psql(`update printing_settings set ${column} = null where ${column} in (select id from printing_printer where name like 'e2e %')`);
    }
    psql(`delete from printing_printer where name like 'e2e %'`);
    cleanInvoices();
  } finally {
    cleanSales();
    cleanInventory();
    restoreDrawer();
  }
});

const jobsOf = (context: BrowserContext, printer: string): Promise<Job[]> => printerJobs<Job>(context, printer);

/** The newest job of `printer` once there are `count`. */
async function newest(context: BrowserContext, printer: string, count: number): Promise<Job> {
  await expect.poll(async () => (await jobsOf(context, printer)).length).toBe(count);
  return (await jobsOf(context, printer))[0];
}

async function tillReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await shown(page).locator('[data-testid^=pos-product-], [data-testid=pos-grid-empty]').first().waitFor({ state: 'visible' });
}

async function addCoffee(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-search-trigger]').click();
  const search = page.locator('[data-testid=pos-search]');
  await search.locator('input').fill(coffee.sku);
  await search.locator(`[data-testid=pos-search-${coffee.id}]`).click();
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(/1[.,]50/);
}

test('PRINTING-F07, F13, F08: the charge queues its receipt (the drawer only with cash) and «Print» a copy @smoke', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await addCoffee(page);
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await expect(sheet).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${methods.cash}]`).click();
  await sheet.locator('[data-testid=sale-checkout-keypad-5]').click();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();

  // In the charge's own transaction: the receipt, with the order to open the drawer (cash came in).
  await expect(toastSaying(page, WAITS)).toBeVisible();
  const cash = await newestSaleOf(context, coffee.sku);
  const receipt = await newest(context, till, 1);
  expect([receipt.document_type, receipt.format, receipt.source_app, receipt.reference, receipt.printer_name, receipt.open_drawer]).toEqual([
    'receipt',
    'receipt',
    'sale',
    cash.invoice_number || cash.number,
    TILL,
    true,
  ]);
  const documentModal = page.locator('[data-testid=sale-document-modal]');
  await expect(documentModal).toBeVisible();
  await flowShots(page, 'PRINTING-F07', async (p) => {
    await expect(p.locator('[data-testid=sale-document-modal] [data-testid=sale-document-print]')).toBeEnabled();
  });

  // «Print» on the document: the queue takes a copy («DUPLICATE»), not the screen.
  await documentModal.locator('[data-testid=sale-document-print]').click();
  const copy = await newest(context, till, 2);
  expect([copy.document_type, copy.reference, copy.open_drawer]).toEqual(['receipt', cash.invoice_number || cash.number, false]);
  await documentModal.locator('[data-testid=sale-document-close]').click();
  await expect(documentModal).toBeHidden();

  // A card charge: the receipt, but the drawer stays shut.
  const card = await chargeByApi(context, { lines: [{ product: coffee.sku, quantity: '1' }], payments: [{ method: 'card' }] });
  const byCard = await newest(context, till, 3);
  expect([byCard.reference, byCard.open_drawer]).toEqual([card.invoice_number || card.number, false]);
});

test('PRINTING-F08: «Reprint» on a row of Sales queues a copy of its receipt', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/sales');
  const sale = await chargeByApi(context, { lines: [{ product: coffee.sku, quantity: '2' }], payments: [{ method: 'card' }] });
  const before = (await jobsOf(context, till)).length;
  const row = shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`);
  await expect(row.first()).toBeVisible();
  await rowAction(page, 'sales-table', sale.id, 'reprint');
  await expect(toastSaying(page, WAITS)).toBeVisible();
  const copy = await newest(context, till, before + 1);
  expect([copy.document_type, copy.reference, copy.source_app]).toEqual(['receipt', sale.invoice_number || sale.number, 'sale']);
  await flowShots(page, 'PRINTING-F08', async (p) => {
    await expect(shown(p).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`).first()).toBeVisible();
  });
});

test('PRINTING-F09: «Print bill» of an open check queues the bill, each press one', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  const before = (await jobsOf(context, till)).length;
  await tillReady(page);
  await addCoffee(page);
  await shown(page).locator('[data-testid=pos-prebill]').click();
  const bill = page.locator('ion-modal[data-testid=pos-prebill]');
  await expect(bill).toBeVisible();
  await expect(bill.locator('[data-testid=pos-prebill-print]')).toBeEnabled();
  await bill.locator('[data-testid=pos-prebill-print]').click();
  await expect(toastSaying(page, WAITS)).toBeVisible();
  const queued = await newest(context, till, before + 1);
  expect([queued.document_type, queued.source_app, queued.open_drawer]).toEqual(['prebill', 'sale', false]);
  await flowShots(page, 'PRINTING-F09', async (p) => {
    await expect(p.locator('ion-modal[data-testid=pos-prebill] [data-testid=pos-prebill-print]')).toBeEnabled();
  });
  await bill.locator('[data-testid=pos-prebill-close]').click();
  await expect(bill).toBeHidden();
});

test('INVOICE-F18 → PRINTING-F08: «Print / PDF» of an invoice queues its A4 page for the system printer', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  const created = await issueByHand(context, {
    customer_name: `e2e Talleres ${RUN}`,
    customer_tax_id: 'B12345674',
    customer_address: 'Calle Luna 3, Madrid',
    lines: [{ description: 'e2e Course', quantity: '1', unit_price: 10000, tax_rate: '21' }],
  });
  await openInvoice(page, created);
  // No device prints the office's printer yet: at each size, a press says the page waits in its queue.
  await fleetShots(page, 'INVOICE-F18-waits', async (p) => {
    await dismissToasts(p);
    await pressBarAction(p, 'invoice-document-print');
    await expect(toastSaying(p, waitsIn(OFFICE))).toBeVisible();
  });
  await dismissToasts(page);
  await setUpFromItself(context, OFFICE_DEVICE, `e2e Office device ${RUN}`, office);
  await fleetShots(page, 'INVOICE-F18-sent', async (p) => {
    await dismissToasts(p);
    await pressBarAction(p, 'invoice-document-print');
    await expect(toastSaying(p, `Sent to ${OFFICE}.`)).toBeVisible();
  });
  const page_ = await newest(context, office, 6);
  expect([page_.document_type, page_.format, page_.reference, page_.source_app, page_.printer_name]).toEqual([
    'invoice',
    'a4',
    created.number,
    'invoice',
    OFFICE,
  ]);
  // The receipt printer never takes an A4 page.
  expect((await jobsOf(context, till)).some((job) => job.format === 'a4')).toBe(false);
  await flowShots(page, 'PRINTING-F08-invoice', async (p) => {
    await expect(a4(p)).toContainText(created.number);
  });
});
