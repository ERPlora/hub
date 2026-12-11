// The table an order from its QR waits at, end to end in a browser: with «Accept orders automatically» off, the phone
// at a free table sends its order from the table's page while «Choose table» is open on the till, and the till shows
// that table Occupied without reloading, with no check opened and nothing sent to the kitchen, and still tappable with
// the QR mark, to decide the order from the till. On the floor plan the
// same table is Occupied too, and a tap offers to seat its party, as a free table does. Rejected, the table is free
// again in the same sheet. A reserved table whose order waits is Occupied as well, and Reserved again once its order
// is rejected. The run's tables, zone, dish and checks are removed after it.
// flow: ONLINE_ORDER-F05, SALE-F19, TABLE-F09

import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { capture } from './captures';
import {
  addDishAndOpenTheOrder,
  endPhoneRun,
  newTableCode,
  type PhoneRun,
  runTable,
  sendFromTable,
  startPhoneRun,
} from './online-order-helpers';
import { addToTill, stamp, tillReady } from './sale-helpers';

const RUN = stamp();
const ZONE = `e2e Terrace ${RUN}`;
/** The run's table number: unique, so the till's search finds only it. */
const NUMBER = RUN;
const CURRENT_CHECK_KEY = 'erplora.sale.pos.currentCheck';
const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];

let started: PhoneRun;
let tillCheck: string | null = null;

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, ZONE, { name: `e2e Croquettes ${RUN}`, sku: `E2E-TAKEN-${RUN}`, price: 750 });
});

test.afterAll(async () => {
  try {
    if (tillCheck) await api(started.owner, A, 'POST', '/sale/orders/void_ordered', { order_id: tillCheck });
  } finally {
    await endPhoneRun(started);
  }
});

/** `page` at each size, once `ready` holds there, kept with the test's results as `<name>-<width>x<height>`. */
async function atEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await ready();
    const body = await capture(page, `${name}-${size.width}x${size.height}`);
    await test.info().attach(`${name}-${size.width}x${size.height}`, { body, contentType: 'image/png' });
  }
}

async function statusOf(tableId: string): Promise<string> {
  const table = await api<{ status: string }>(started.owner, A, 'GET', `/table/tables/detail?id=${tableId}`);
  expect(table.status, JSON.stringify(table.data)).toBe(200);
  return table.data.status;
}

async function reject(tableId: string): Promise<void> {
  const orderId = psql(`select id from online_order_order where table_id = '${tableId}' and status = 'pending'`);
  const rejected = await api(started.owner, A, 'POST', '/online_order/orders/reject', { id: orderId });
  expect(rejected.status, JSON.stringify(rejected.data)).toBe(200);
}

test('ONLINE_ORDER-F05: an order from the table’s QR takes the table on the till and the plan at once, and rejecting it frees it', async () => {
  const { owner, page, phone, run } = started;
  const tableId = await runTable(started, NUMBER);
  const code = await newTableCode(owner, tableId);

  // The till with a check on screen and «Choose table» open on the run's free table.
  await page.setViewportSize(SIZES[0]);
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await addToTill(page, { id: run.productId, sku: `E2E-TAKEN-${RUN}` });
  tillCheck = await page.evaluate((key) => localStorage.getItem(key), CURRENT_CHECK_KEY);
  await shown(page).locator('[data-testid=pos-table-trigger]').click();
  const sheet = page.locator('ion-modal[data-testid=pos-table]');
  await sheet.locator('ion-searchbar input').fill(NUMBER);
  const tile = sheet.locator(`[data-testid=pos-table-tile-${tableId}]`);
  await expect(tile).toContainText('Available');

  // The customer orders from the table's page.
  await phone.goto(`${A}/p/a/order/${code}`);
  const order = await addDishAndOpenTheOrder(phone, run.productId);
  await order.locator('[data-testid=oo-order-sheet-submit]').click();
  await expect(phone.locator('[data-testid=oo-order-view]')).toHaveCount(0);

  // The till, untouched, shows the table taken: nothing reloaded, no check opened, nothing in the kitchen.
  await expect(tile).toContainText('Occupied');
  await expect(tile).toBeEnabled();
  await expect(tile.locator('[data-testid=pos-waiting-mark]')).toBeVisible();
  expect(psql(`select status from online_order_order where table_id = '${tableId}'`)).toBe('pending');
  expect(psql(`select count(*) from table_tablesession where table_id = '${tableId}'`)).toBe('0');
  await atEachSize(page, 'online-order-table-taken-till', async () => {
    await expect(tile).toBeVisible();
  });

  // The plan paints it the same, and a tap offers to seat its party as a free table does.
  const plan = await owner.newPage();
  await plan.goto(`${A}/table/floor-plan`);
  await shown(plan).locator('[data-testid=table-floor-mode-service]').click();
  await shown(plan).locator(`[data-testid=table-floor-zone-tab-${run.zoneId}]`).click();
  const onPlan = shown(plan).locator(`[data-testid=table-floor-tile-${tableId}]`);
  await expect(onPlan).toContainText('Occupied');
  await onPlan.click();
  const tableSheet = plan.locator('ion-modal[data-testid=table-sheet]');
  await expect(tableSheet.locator('[data-testid=table-guests]')).toBeVisible();
  await atEachSize(plan, 'online-order-table-taken-plan', async () => {
    await expect(tableSheet.locator('[data-testid=table-guests]')).toBeVisible();
  });
  await plan.close();

  // Rejected, the table is free again in the same sheet.
  await reject(tableId);
  await expect(tile).toContainText('Available');
  await expect(tile).toBeEnabled();
  await expect(tile.locator('[data-testid=pos-waiting-mark]')).toHaveCount(0);
});

test('ONLINE_ORDER-F05: a reserved table whose order waits is Occupied, and Reserved again once the order is rejected', async () => {
  const { owner, phone, run } = started;
  const tableId = await runTable(started, `${NUMBER}R`);
  const start = new Date(Date.now() + 10 * 60_000);
  const held = await api(owner, A, 'POST', '/table/holds', {
    table_id: tableId,
    source_ref: `e2e-taken-${RUN}`,
    held_from: start.toISOString(),
    held_until: new Date(start.getTime() + 2 * 3_600_000).toISOString(),
    party_size: 2,
    label: 'Pedro',
  });
  expect(held.status, JSON.stringify(held.data)).toBe(201);
  expect(await statusOf(tableId)).toBe('reserved');

  await sendFromTable(phone, await newTableCode(owner, tableId), { product_id: run.productId, quantity: 1 });
  expect(await statusOf(tableId)).toBe('occupied');
  await reject(tableId);
  expect(await statusOf(tableId)).toBe('reserved');
  expect(psql(`select status from table_hold where table_id = '${tableId}'`)).toBe('held');
});
