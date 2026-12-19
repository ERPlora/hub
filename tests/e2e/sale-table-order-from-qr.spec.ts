// A table whose order from its QR waits, decided from the till in a browser, with the real Tables, Sales and Online
// orders: the phone at a free table sends its order while the till is open, and without reloading the table button
// carries the waiting signal and «Choose table» shows the table Occupied, tappable and blinking with the QR mark. A tap
// stops the blinking and opens the order on the till, its total, when it arrived and its dish; «Accept» closes both
// windows and leaves the table's check on the till, which goes on selling (a bar check with lines is asked about
// first), and «Reject», once confirmed, leaves the table free. With reduced motion nothing blinks and the mark
// stays. An order decided elsewhere while its window is open closes the window. The run's tables, zone, dish and checks
// are removed after it.
// flow: SALE-F19, ONLINE_ORDER-F05

import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { addToTill, openTillCart, stamp, tillReady } from './sale-helpers';
import { toastSaying } from './toast-helpers';
import {
  atEachSize,
  endPhoneRun,
  newTableCode,
  type PhoneRun,
  runTable,
  sendFromTable,
  startPhoneRun,
  TILL_SIZES,
} from './online-order-helpers';

const RUN = stamp();
const ZONE = `e2e Patio ${RUN}`;
const DISH = `e2e Croquettes ${RUN}`;
const SKU = `E2E-QRTABLE-${RUN}`;
let started: PhoneRun;

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, ZONE, { name: DISH, sku: SKU, price: 750 });
});

test.afterAll(async () => {
  await endPhoneRun(started);
});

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

/** How many lines the open check of the table has. */
const linesAt = (tableId: string) =>
  psql(`select count(*) from sale_orderline l join table_tablesession s on s.order_id = l.order_id
        where s.table_id = '${tableId}' and s.status = 'open'`);

/** Both windows of «Choose table» are gone and the till has the table's check, which an online order opened. */
async function expectTheTablesCheck(page: Page, number: string): Promise<void> {
  await expect(page.locator('ion-modal[data-testid=pos-table-order]')).toBeHidden();
  await expect(page.locator('ion-modal[data-testid=pos-table]')).toBeHidden();
  const heading = shown(page).locator('.pos-heading');
  await expect(heading.locator('[data-testid=pos-table-chip]')).toHaveText(`Table ${number}`);
  await expect(heading.locator('[data-testid=pos-online-chip]')).toHaveText('Online order');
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
  await page.setViewportSize(TILL_SIZES[0]);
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

  // «Accept» opens the table's check and leaves it on the till, with both windows closed.
  await order.locator(`[data-testid=pos-table-order-${orderId}-accept]`).click();
  await expect(toastSaying(page, `Table ${number}'s order accepted.`)).toBeVisible();
  expect(statusOf(orderId)).toBe('accepted');
  expect(psql(`select count(*) from table_tablesession where table_id = '${tableId}' and status = 'open'`)).toBe('1');
  await expectTheTablesCheck(page, number);
  await atEachSize(page, 'sale-table-order-accepted', async () => {
    await openTillCart(page);
    await expect(shown(page).locator('[data-testid=pos-table-chip]')).toBeVisible();
  });

  // The till takes taps again, and what it adds goes into the table's check.
  await addToTill(page, { id: started.run.productId, sku: SKU });
  await expect.poll(() => linesAt(tableId)).toBe('2');
});

test('SALE-F19: with a bar check half done, accepting a table’s order asks about it before its check takes the till', async () => {
  const { page } = started;
  const number = `${RUN}B`;
  await page.setViewportSize(TILL_SIZES[0]);
  await login(page, A, '/sale/pos');
  await tillReady(page);
  const { tableId, orderId } = await tableWithAnOrder(number);
  // The till forgets the table's check another test left on it: what it adds now opens a bar check.
  await page.evaluate(() => localStorage.removeItem('erplora.sale.pos.currentCheck'));
  await page.reload();
  await tillReady(page);
  await addToTill(page, { id: started.run.productId, sku: SKU });

  await (await pickerOn(page, number, tableId)).click();
  await page.locator(`[data-testid=pos-table-order-${orderId}-accept]`).click();
  const dirty = page.locator('ion-modal[data-testid=pos-dirty]');
  await expect(dirty.locator('[data-testid=pos-dirty-body]')).toBeVisible();
  await expect(page.locator('ion-modal[data-testid=pos-table]')).toBeHidden();
  await dirty.locator('[data-testid=pos-dirty-park]').click();
  await expect(dirty).toBeHidden();
  await expectTheTablesCheck(page, number);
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
