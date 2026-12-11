// A table whose order from its QR waits, decided from the till in a browser, with the real Tables, Sales and Online
// orders: the phone at a free table sends its order while the till is open, and without reloading the table button
// carries the waiting signal and «Choose table» shows the table Occupied, tappable and blinking with the QR mark. A tap
// stops the blinking and opens the order on the till, its total, when it arrived and its dish; «Accept» opens the
// table's check, and «Reject», once confirmed, leaves the table free. With reduced motion nothing blinks and the mark
// stays. An order decided elsewhere while its window is open closes the window. The run's tables, zone, dish and checks
// are removed after it.
// flow: SALE-F19, ONLINE_ORDER-F05

import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { capture } from './captures';
import { endPhoneRun, newTableCode, type PhoneRun, runTable, sendFromTable, startPhoneRun } from './online-order-helpers';
import { stamp, tillReady } from './sale-helpers';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const ZONE = `e2e Patio ${RUN}`;
const DISH = `e2e Croquettes ${RUN}`;
const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];

let started: PhoneRun;

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, ZONE, { name: DISH, sku: `E2E-QRTABLE-${RUN}`, price: 750 });
});

test.afterAll(async () => {
  await endPhoneRun(started);
});

/** `page` at each size, once `ready` holds there, kept with the test's results as `<name>-<width>x<height>`. */
async function atEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await ready();
    const body = await capture(page, `${name}-${size.width}x${size.height}`);
    await test.info().attach(`${name}-${size.width}x${size.height}`, { body, contentType: 'image/png' });
  }
  await page.setViewportSize(SIZES[0]);
}

const orderOf = (tableId: string) => psql(`select id from online_order_order where table_id = '${tableId}'`);
const statusOf = (orderId: string) => psql(`select status from online_order_order where id = '${orderId}'`);

/** A table of the run numbered `number` whose phone sent two of the run's dish: the table and its waiting order. */
async function tableWithAnOrder(number: string): Promise<{ tableId: string; orderId: string }> {
  const { owner, phone, run } = started;
  const tableId = await runTable(started, number);
  await sendFromTable(phone, await newTableCode(owner, tableId), { product_id: run.productId, quantity: 2 });
  const orderId = orderOf(tableId);
  expect(statusOf(orderId)).toBe('pending');
  return { tableId, orderId };
}

/** The till on screen with «Choose table» open on the table numbered `number`: its tile. */
async function pickerOn(page: Page, number: string, tableId: string): Promise<Locator> {
  await shown(page).locator('[data-testid=pos-table-trigger]').click();
  const sheet = page.locator('ion-modal[data-testid=pos-table]');
  await sheet.locator('ion-searchbar input').fill(number);
  return sheet.locator(`[data-testid=pos-table-tile-${tableId}]`);
}

test('SALE-F19: the table where an order from its QR waits blinks on the till, and its order is accepted from it', async () => {
  const { page } = started;
  const number = RUN;
  await page.setViewportSize(SIZES[0]);
  await login(page, A, '/sale/pos');
  await tillReady(page);
  const trigger = shown(page).locator('[data-testid=pos-table-trigger]');
  await expect(trigger).toHaveAttribute('title', 'Assign table');

  const { tableId, orderId } = await tableWithAnOrder(number);

  // The till, untouched, carries the signal on its table button, and the picker on the table.
  // Ionic hands the name to its inner button; the title stays on the element.
  await expect(trigger).toHaveAttribute('title', 'Assign table · Order to accept');
  await expect(trigger.getByRole('button', { name: 'Assign table · Order to accept' })).toBeAttached();
  await expect(shown(page).locator('.pos-waiting--blink [data-testid=pos-table-trigger]')).toBeVisible();
  const tile = await pickerOn(page, number, tableId);
  await expect(tile).toContainText('Occupied');
  await expect(tile).toBeEnabled();
  await expect(tile.locator('[data-testid=pos-waiting-mark]')).toHaveAttribute('aria-label', 'Order to accept');
  await expect(tile.locator('.pos-waiting--blink')).toHaveCount(1);
  await atEachSize(page, 'sale-table-order-blinks', async () => {
    await expect(tile).toBeVisible();
  });

  // A tap opens the order on the till, seats nothing and stops the blinking.
  await tile.click();
  const order = page.locator('ion-modal[data-testid=pos-table-order]');
  await expect(order.locator('[data-testid=pos-table-order-title]')).toHaveText(`Table ${number} · ${ZONE}`);
  const line = order.locator(`[data-testid=pos-table-order-${orderId}-line-0]`);
  await expect(line.locator('.ep-order-ticket__qty')).toHaveText('2×');
  await expect(line.locator('.ep-order-ticket__name')).toHaveText(DISH);
  await expect(order.locator(`[data-testid=pos-table-order-${orderId}-total]`)).toContainText('15.00');
  await expect(order.locator(`[data-testid=pos-table-order-${orderId}-time]`)).toContainText('Arrived at');
  await expect(tile.locator('.pos-waiting--blink')).toHaveCount(0);
  await expect(tile.locator('[data-testid=pos-waiting-mark]')).toBeAttached();
  expect(psql(`select count(*) from table_tablesession where table_id = '${tableId}'`)).toBe('0');
  await atEachSize(page, 'sale-table-order-sheet', async () => {
    await expect(order.locator(`[data-testid=pos-table-order-${orderId}-accept]`)).toBeVisible();
  });

  // «Accept» opens the table's check: the table is a check's, out of reach, and nothing waits any longer.
  await order.locator(`[data-testid=pos-table-order-${orderId}-accept]`).click();
  await expect(order).toBeHidden();
  await expect(toastSaying(page, `Table ${number}'s order accepted.`)).toBeVisible();
  expect(statusOf(orderId)).toBe('accepted');
  expect(psql(`select count(*) from table_tablesession where table_id = '${tableId}' and status = 'open'`)).toBe('1');
  await expect(tile).toBeDisabled();
  await expect(tile.locator('[data-testid=pos-waiting-mark]')).toHaveCount(0);
  await page.locator('ion-modal[data-testid=pos-table] [data-testid=pos-table-close]').click();
  await expect(trigger).toHaveAttribute('title', 'Assign table');
});

test('SALE-F19: with reduced motion the mark stays fixed, and the order is rejected from its table once confirmed', async () => {
  const { page } = started;
  const number = `${RUN}R`;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await login(page, A, '/sale/pos');
    await tillReady(page);
    const { tableId, orderId } = await tableWithAnOrder(number);
    const tile = await pickerOn(page, number, tableId);
    await expect(tile.locator('[data-testid=pos-waiting-mark]')).toBeVisible();
    expect(await tile.locator('.pos-waiting').evaluate((mark) => getComputedStyle(mark).animationName)).toBe('none');

    await tile.click();
    const order = page.locator('ion-modal[data-testid=pos-table-order]');
    await order.locator(`[data-testid=pos-table-order-${orderId}-reject]`).click();
    const confirm = page.locator('.ep-confirm-dialog').last();
    await expect(confirm).toContainText(`Reject table ${number}'s order?`);
    await confirm.getByRole('button', { name: 'Reject' }).click();
    await expect(order).toBeHidden();
    await expect(toastSaying(page, `Table ${number}'s order rejected.`)).toBeVisible();
    expect(statusOf(orderId)).toBe('rejected');
    await expect(tile).toContainText('Available');
    await expect(tile.locator('[data-testid=pos-waiting-mark]')).toHaveCount(0);
  } finally {
    await page.emulateMedia({ reducedMotion: null });
  }
});

test('SALE-F19: an order decided elsewhere while its window is open closes the window', async () => {
  const { owner, page } = started;
  const number = `${RUN}D`;
  await login(page, A, '/sale/pos');
  await tillReady(page);
  const { tableId, orderId } = await tableWithAnOrder(number);
  await (await pickerOn(page, number, tableId)).click();
  const order = page.locator('ion-modal[data-testid=pos-table-order]');
  await expect(order.locator(`[data-testid=pos-table-order-${orderId}-accept]`)).toBeVisible();

  const rejected = await api(owner, A, 'POST', '/online_order/orders/reject', { id: orderId });
  expect(rejected.status, JSON.stringify(rejected.data)).toBe(200);
  await expect(order).toBeHidden();
});
