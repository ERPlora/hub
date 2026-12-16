// A table's customer cancelling, from the table's page, the order nobody has accepted yet, end to end in a browser:
// with «Choose table» open on the till, the phone sends its order and the till shows the table Occupied; the customer
// cancels it from «Your orders», confirming, and the order shows Cancelled, what it had is back in the phone's order,
// open to change it, and the till, untouched, shows the table Available again, with nothing waiting and nothing in the
// kitchen. Sent again, it waits as any order. The phone is captured at the three sizes. The run's tables, zone, dish and
// checks are removed after it.
// flow: ONLINE_ORDER-F19, ONLINE_ORDER-F05, SALE-F19

import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import {
  addDishAndOpenTheOrder,
  atEachSize,
  endPhoneRun,
  newTableCode,
  type PhoneRun,
  runTable,
  startPhoneRun,
  TILL_SIZES,
} from './online-order-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { addToTill, stamp, tillReady } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
const ZONE = `e2e Patio ${RUN}`;
const DISH = `e2e Bravas ${RUN}`;
const CURRENT_CHECK_KEY = 'erplora.sale.pos.currentCheck';
let started: PhoneRun;
let tillCheck: string | null = null;

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, ZONE, { name: DISH, sku: `E2E-CANCEL-${RUN}`, price: 550 });
});

test.afterAll(async () => {
  try {
    if (tillCheck) await api(started.owner, A, 'POST', '/sale/orders/void_ordered', { order_id: tillCheck });
  } finally {
    await endPhoneRun(started);
  }
});

function ordersOf(tableId: string): string {
  return psql(`select string_agg(status, ',' order by created_at) from online_order_order where table_id = '${tableId}'`);
}

test('ONLINE_ORDER-F19: the customer cancels their waiting order, gets it back to change it, and the till frees the table at once', async () => {
  const { owner, page, phone, run } = started;
  const tableId = await runTable(started, RUN);
  const code = await newTableCode(owner, tableId);

  await page.setViewportSize(TILL_SIZES[0]);
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await addToTill(page, { id: run.productId, sku: `E2E-CANCEL-${RUN}` });
  tillCheck = await page.evaluate((key) => localStorage.getItem(key), CURRENT_CHECK_KEY);
  await shown(page).locator('[data-testid=pos-table-trigger]').click();
  const sheet = page.locator('ion-modal[data-testid=pos-table]');
  await sheet.locator('ion-searchbar input').fill(RUN);
  const tile = sheet.locator(`[data-testid=pos-table-tile-${tableId}]`);
  await expect(tile).toContainText('Available');

  await phone.goto(`${A}/p/a/order/${code}`);
  const order = await addDishAndOpenTheOrder(phone, run.productId);
  await order.locator('[data-testid=oo-order-sheet-submit]').click();
  await expect(phone.locator('[data-testid=oo-order-view]')).toHaveCount(0);
  await expect(tile).toContainText('Occupied');
  const sent = shown(phone).locator('[data-testid^=oo-sent-order-]');
  await expect(sent).toHaveAttribute('data-status', 'pending');
  // Only its icon shows: Ionic hands its name to the button it draws inside.
  const cancel = sent.getByRole('button', { name: 'Cancel order' });
  await expect(cancel).toBeVisible();
  await atEachSize(phone, 'online-order-cancel-pending', async () => {
    await expect(cancel).toBeVisible();
  });

  await cancel.click();
  const confirm = phone.locator('.ep-confirm-dialog').last();
  await expect(confirm).toContainText('Cancel this order?');
  await confirm.getByRole('button', { name: 'Cancel order' }).click();
  await expect(sent).toHaveAttribute('data-status', 'cancelled');
  await expect(sent).toContainText('You cancelled it.');
  const again = phone.locator('[data-testid=oo-order-sheet]').last();
  await expect(again).toContainText(DISH);
  await atEachSize(phone, 'online-order-cancel-back-in-the-order', async () => {
    await expect(again).toContainText(DISH);
  });

  // The till, untouched, frees the table; nothing waits, no check opened, nothing went to the kitchen.
  await expect(tile).toContainText('Available');
  await expect(tile.locator('[data-testid=pos-waiting-mark]')).toHaveCount(0);
  expect(ordersOf(tableId)).toBe('cancelled');
  expect(psql(`select count(*) from table_tablesession where table_id = '${tableId}'`)).toBe('0');
  const waiting = await api<{ rows: { id: string }[] }>(owner, A, 'GET', '/online_order/orders');
  expect(waiting.status, JSON.stringify(waiting.data)).toBe(200);
  const cancelled = psql(`select id from online_order_order where table_id = '${tableId}'`);
  expect(waiting.data.rows.map((row) => row.id)).not.toContain(cancelled);

  // Sent again, it waits as any order.
  await again.locator('[data-testid=oo-order-sheet-submit]').click();
  await expect(phone.locator('[data-testid=oo-order-view]')).toHaveCount(0);
  await expect(tile).toContainText('Occupied');
  expect(ordersOf(tableId)).toBe('cancelled,pending');
});
