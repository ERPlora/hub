// The table an order from its QR waits at, end to end in a browser: with «Accept orders automatically» off, the phone
// at a free table sends its order from the table's page while «Choose table» is open on the till, and the till shows
// that table Occupied without reloading. The order still waits to be accepted, with nothing in the table's check and
// nothing sent to the kitchen. Rejected, the table is free again in the same sheet. The run's table, zone, dish and
// checks are removed after it.
// flow: ONLINE_ORDER-F05, SALE-F19

import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import {
  addDishAndOpenTheOrder,
  endPhoneRun,
  newTableCode,
  type PhoneRun,
  runTable,
  startPhoneRun,
} from './online-order-helpers';
import { addToTill, shots, stamp, tillReady } from './sale-helpers';

const RUN = stamp();
const ZONE = `e2e Terrace ${RUN}`;
/** The run's table number: unique, so the till's search finds only it. */
const NUMBER = RUN;
const CURRENT_CHECK_KEY = 'erplora.sale.pos.currentCheck';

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

test('ONLINE_ORDER-F05: an order from the table’s QR takes the table on the till at once, and rejecting it frees it', async () => {
  const { owner, page, phone, run } = started;
  const tableId = await runTable(started, NUMBER);
  const code = await newTableCode(owner, tableId);

  // The till with a check on screen and «Choose table» open on the run's free table.
  await page.setViewportSize({ width: 1440, height: 900 });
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

  // The till, untouched, shows the table taken: nothing reloaded.
  await expect(tile).toContainText('Occupied');
  await expect(tile).toBeDisabled();
  const orderId = psql(`select id from online_order_order where table_id = '${tableId}'`);
  expect(psql(`select status from online_order_order where id = '${orderId}'`)).toBe('pending');
  const checkLines = `select count(*) from table_tablesession s join sale_orderline l on l.order_id = s.order_id
    where s.table_id = '${tableId}' and s.status = 'open'`;
  expect(psql(checkLines)).toBe('0');
  await shots(page, 'online-order-table-taken', async () => {
    await expect(tile).toBeVisible();
  });

  // Rejected, the table is free again in the same sheet.
  const rejected = await api(owner, A, 'POST', '/online_order/orders/reject', { id: orderId });
  expect(rejected.status, JSON.stringify(rejected.data)).toBe(200);
  await expect(tile).toContainText('Available');
  await expect(tile).toBeEnabled();
});
