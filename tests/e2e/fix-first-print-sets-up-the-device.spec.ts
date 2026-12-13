// The first paper from a new device inside the app sets that device up (apps/printing/WORKBOOK.md PRINTING-F18, F09,
// F07), in Chrome, in a business with a receipt printer that no device prints yet:
//   - from a browser, the owner's bill waits in the printer's queue, no device is set up and the till says it waits
//     there, in the three viewports;
//   - from the app on a new device (a fake `window.__TAURI__` against the Hub's real /ws/print), the owner's bill sets
//     that device up as «Device N» with that printer, without going through Printing → Devices: the device prints it,
//     with what waited before, the queue says «Printed» and Devices lists it as «This device».
// What is made here is deleted, and the settings put back, after it.
// flow: PRINTING-F18
import { randomUUID } from 'node:crypto';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { appPage, calls } from './fake-print-app';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { fleetShots, forgetDevices, printerJobs } from './printing-helpers';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { addToTill, cleanSales, stamp } from './sale-helpers';
import { dismissToasts, toastSaying } from './toast-helpers';

test.describe.configure({ mode: 'serial' });

const RUN = stamp();
const PRINTER = `e2e FPD ${RUN}`;
const ADDRESS = '10.0.0.79';
const TARGET = `network:${ADDRESS}:9100`;
const KEY = 'FIX-FIRST-PRINT-SETS-UP-THE-DEVICE';
/** The new device's own id: no device of the business has it. */
const DEVICE = randomUUID();
const WAITS = `In ${PRINTER}'s queue, but no device is printing now: it comes out once the one next to that printer is on and set up in Printing › Devices.`;

interface Job {
  id: string;
  status: string;
  attempts: number;
  document_type: string;
}

let printer: string;
let coffee: Product;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/sale/pos');
  const created = await api<{ id: string }>(context, A, 'POST', '/printing/printers', {
    name: PRINTER,
    kind: 'network',
    address: ADDRESS,
    usage: 'receipt',
  });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  printer = created.data.id;
  const chosen = await api(context, A, 'POST', '/printing/settings', { receipt_printer: printer });
  expect(chosen.status, JSON.stringify(chosen.data)).toBe(200);
  coffee = await createProduct(context, { name: `E2E FPD Coffee ${RUN}`, sku: `E2E-FPD-${RUN}`, price: 150 });
  await context.close();
});

test.afterAll(() => {
  try {
    forgetDevices('e2e FPD %', { ids: [DEVICE] });
    psql(`delete from printing_printjob where printer_id in (select id from printing_printer where name like 'e2e FPD %')`);
    psql(`update printing_settings set receipt_printer_id = null where receipt_printer_id in (select id from printing_printer where name like 'e2e FPD %')`);
    psql(`delete from printing_printer where name like 'e2e FPD %'`);
  } finally {
    cleanSales();
    cleanInventory();
  }
});

const jobsOf = (context: BrowserContext): Promise<Job[]> => printerJobs<Job>(context, printer);

const devicesOfPrinter = (): string => psql(`select count(*) from printing_printdevice_printers where printer_id = '${printer}'`);

/** The till with a coffee on its open check. */
async function checkWithCoffee(page: Page): Promise<void> {
  await addToTill(page, coffee);
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(/1[.,]50/);
}

/** «Print bill» of the open check, pressed once its window is up. */
async function printBill(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-prebill]').click();
  const bill = page.locator('ion-modal[data-testid=pos-prebill]');
  await expect(bill.locator('[data-testid=pos-prebill-print]')).toBeEnabled();
  await bill.locator('[data-testid=pos-prebill-print]').click();
}

async function closeBill(page: Page): Promise<void> {
  const bill = page.locator('ion-modal[data-testid=pos-prebill]');
  await bill.locator('[data-testid=pos-prebill-close]').click();
  await expect(bill).toBeHidden();
}

test('PRINTING-F07, F09: from a browser the bill waits in the queue, nothing is set up, and the till says it waits', async ({ page, context }) => {
  await login(page, A, '/sale/pos');
  await checkWithCoffee(page);
  // One press at each size, the toast in its screenshot: the bill window of the press before is closed first.
  await fleetShots(page, `${KEY}-waits`, async (p) => {
    if (await p.locator('ion-modal[data-testid=pos-prebill]').isVisible()) {
      await dismissToasts(p);
      await closeBill(p);
    }
    await printBill(p);
    await expect(toastSaying(p, WAITS)).toBeVisible();
  });
  await dismissToasts(page);
  await closeBill(page);
  await expect.poll(async () => (await jobsOf(context)).length).toBe(3);
  const jobs = await jobsOf(context);
  expect(jobs.map((job) => [job.document_type, job.status, job.attempts])).toEqual(Array(3).fill(['prebill', 'pending', 0]));
  expect(devicesOfPrinter()).toBe('0');
});

test('PRINTING-F18: the owner’s bill from the app on a new device sets it up and the device prints it', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await appPage(page, '/sale/pos', ADDRESS, DEVICE);
  await checkWithCoffee(page);
  await printBill(page);
  await expect(toastSaying(page, `Sent to ${PRINTER}.`)).toBeVisible();
  await expect.poll(async () => (await jobsOf(context)).length).toBe(4);
  const bill = (await jobsOf(context))[0];
  // Set up by printing from it, it drains the printer's queue: this bill and the three that waited for a device.
  await expect.poll(async () => (await jobsOf(context)).map((job) => job.status)).toEqual(Array(4).fill('done'));
  const printed = (await calls(page)).filter((call) => call.command === 'erplora_print');
  expect(printed.map((call) => call.args?.printerId)).toEqual(Array(4).fill(TARGET));
  expect(printed.map((call) => call.args?.jobId)).toContain(bill.id);
  expect(psql(`select name from printing_printdevice where key = encode(sha256('${DEVICE}'::bytea), 'hex')`)).toMatch(/^Device \d+$/);
  expect(devicesOfPrinter()).toBe('1');
  await closeBill(page);
  await dismissToasts(page);

  await page.goto('/printing/devices');
  const row = shown(page).locator('[data-testid=printing-devices-row]').filter({ hasText: /This device|Este dispositivo/ });
  await expect(row).toContainText(PRINTER);
  await fleetShots(page, 'PRINTING-F18-first-print', async (p) => {
    await expect(shown(p).locator('[data-testid=printing-devices-row]').filter({ hasText: PRINTER }).first()).toBeVisible();
  });
});
