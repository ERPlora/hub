// A dish sold by weight on the table's menu, end to end in a browser: the restaurant sells prawns at €32.00 the kilo.
// On a phone without a session, the table's QR opens the menu, where the prawns say «€32.00 / kg», and their sheet
// takes the weight typed in kilos, as the till does: half a kilo is «Add · €16.00». The order shows the weight with its
// unit, is sent, and the phone's orders say «0.5 kg». The staff's list of orders says it alike, and accepting it puts
// half a kilo at €16.00 into the table's check. The run's table, zone and dish are removed after it.
// flow: ONLINE_ORDER-F03, ONLINE_ORDER-F04

import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { endPhoneRun, newTableCode, type PhoneRun, runTable, startPhoneRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { stamp } from './sale-helpers';

const RUN = stamp();
const ZONE = `e2e Weighed ${RUN}`;
const DISH = `e2e Prawns ${RUN}`;
const LIST = 'online-order-orders';

let started: PhoneRun;

test.beforeAll(async ({ browser }) => {
  const prawns = { name: DISH, sku: `E2E-WEIGHED-${RUN}`, price: 3200, unit: 'kg' };
  started = await startPhoneRun(browser, ZONE, prawns);
});

test.afterAll(async () => {
  if (started) await endPhoneRun(started);
});

/** The run's order line as the database keeps it: «quantity unit total». */
function savedLine(tableId: string): string {
  return psql(
    `select l.quantity || ' ' || l.unit || ' ' || o.total from online_order_orderline l
       join online_order_order o on o.id = l.order_id where o.table_id = '${tableId}'`,
  );
}

/** The table's open check of Sales: its line as «quantity unit total». */
function checkLine(tableId: string): string {
  return psql(
    `select l.quantity || ' ' || l.unit || ' ' || l.line_total from table_tablesession s
       join sale_orderline l on l.order_id = s.order_id where s.table_id = '${tableId}' and s.status = 'open'`,
  );
}

test('ONLINE_ORDER-F03, F04: a dish sold by weight says its price per kilo and is ordered by its weight', async () => {
  const { owner, page, phone, run } = started;
  const tableId = await runTable(started, '931');
  await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
  const view = shown(phone);
  const dish = view.locator(`[data-testid=oo-menu-dish-${run.productId}]`);
  await expect(dish).toContainText('€32.00 / kg');
  for (const size of THREE_SIZES) {
    await phone.setViewportSize(size);
    await dish.scrollIntoViewIfNeeded();
    await untilStill(phone);
    await capture(phone, `ONLINE-ORDER-WEIGHED-menu-${size.width}x${size.height}`);
  }
  await phone.setViewportSize(THREE_SIZES[0]);

  await dish.click();
  const sheet = phone.locator('[data-testid=oo-menu-sheet]').last();
  await expect(sheet.locator('[data-testid=oo-dish-about]')).toContainText('€32.00 / kg');
  await expect(sheet.locator('[data-testid=oo-dish-qty-unit]')).toHaveText('kg');
  const weight = sheet.locator('[data-testid=oo-dish-qty-field]');
  await weight.fill('0.5');
  await weight.blur();
  const add = sheet.locator('[data-testid=oo-menu-sheet-submit]');
  await expect(add).toHaveText('Add · €16.00');
  for (const size of THREE_SIZES) {
    await phone.setViewportSize(size);
    await untilStill(phone);
    await capture(phone, `ONLINE-ORDER-WEIGHED-sheet-${size.width}x${size.height}`);
  }
  await phone.setViewportSize(THREE_SIZES[0]);
  await add.click();

  const bar = phone.locator('[data-testid=oo-order-view]');
  await expect(bar).toHaveText('View order (1) · €16.00');
  await bar.click();
  const order = phone.locator('[data-testid=oo-order-sheet]').last();
  await expect(order.locator('[data-testid=oo-order-lines]')).toContainText('€16.00');
  await expect(order.locator('[data-testid$=-unit]')).toHaveText('kg');
  for (const size of THREE_SIZES) {
    await phone.setViewportSize(size);
    // The sheet slides up on a phone: captured once it is whole on view.
    await expect(order.locator('[data-testid=oo-order-sheet-submit]')).toBeInViewport({ ratio: 1 });
    await untilStill(phone);
    await capture(phone, `ONLINE-ORDER-WEIGHED-order-${size.width}x${size.height}`);
  }
  await phone.setViewportSize(THREE_SIZES[0]);
  await order.locator('[data-testid=oo-order-sheet-submit]').click();
  await expect(view.locator('[data-testid=oo-sent-orders]')).toContainText(`0.5 kg ${DISH}`);
  expect(savedLine(tableId)).toBe('0.500 kg 1600');

  // The staff reads the weight in the list of orders, and accepting it puts half a kilo into the table's check.
  const orderId = psql(`select id from online_order_order where table_id = '${tableId}'`);
  await page.goto(`${A}/online_order/orders`);
  const row = shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);
  await expect(row).toContainText(`0.5 kg ${DISH}`);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-WEIGHED-orders-${size.width}x${size.height}`);
  }
  await page.setViewportSize(THREE_SIZES[2]);
  await rowAction(page, LIST, orderId, 'accept');
  await expect(row).toHaveCount(0);
  expect(checkLine(tableId)).toBe('0.500 kg 1600');
});
