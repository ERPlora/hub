// Orders to accept of Online orders, end to end in a browser: a table without an open check sends an order from the
// phone, which takes the table with an empty check; the bell of the restaurant says «1 order to accept» and leads to the
// list, where the order is accepted: its dishes go into the table's check and its round goes to the kitchen. The table's
// next order goes straight into its check without waiting, and the order of another table is rejected once confirmed,
// which frees that table. On the phone, the order sent from the table's page shows under «Your orders» as pending and
// changes by itself when the staff decides it, reloading keeps it, and a QR regenerated while an order waits shows no
// more orders. The run's tables, zone, dish and checks are removed after it.
// flow: ONLINE_ORDER-F05, ONLINE_ORDER-F06

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { expectTheServersWords, featureNotice, noticeButton, serverCounter } from './action-center';
import { createProduct } from './inventory-helpers';
import { forgetTheRun, letOnlineOrdersGo, newTableCode, ownerWithOnlineOrders, sendFromTable } from './online-order-helpers';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { toasts } from './toast-helpers';

const RUN = stamp();
const ZONE = `e2e Patio ${RUN}`;
const DISH = `e2e Croquettes ${RUN}`;
const LIST = 'online-order-orders';

let owner: BrowserContext;
let visitor: BrowserContext;
let page: Page;
let phone: Page;
const turnedOn: string[] = [];
let zoneId = '';
let productId = '';
const tables: string[] = [];

async function table(number: string): Promise<string> {
  const made = await api<{ id: string }>(owner, A, 'POST', '/table/tables', { zone_id: zoneId, number });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  tables.push(made.data.id);
  return made.data.id;
}

/** The phone at `tableId` orders `quantity` of the run's dish, with a new code of its QR. */
async function send(tableId: string, quantity: number) {
  return sendFromTable(phone, await newTableCode(owner, tableId), { product_id: productId, quantity });
}

/** The page reads a pending order again every 10 seconds: one read, with room. */
const BY_ITSELF = { timeout: 25_000 };

/** The phone orders one of the run's dish from the page the QR `code` opens, as a customer does: the newest order. */
async function orderFromPage(code: string, tableId: string): Promise<string> {
  await phone.goto(`${A}/p/a/order/${code}`);
  await shown(phone).locator(`[data-testid=oo-menu-dish-${productId}]`).click();
  await phone.locator('[data-testid=oo-menu-sheet-submit]').last().click();
  await phone.locator('[data-testid=oo-order-view]').click();
  await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
  await expect(phone.locator('[data-testid=oo-order-view]')).toHaveCount(0);
  return psql(`select id from online_order_order where table_id = '${tableId}' order by created_at desc limit 1`);
}

const sentOnPhone = (orderId: string) => shown(phone).locator(`[data-testid=oo-sent-order-${orderId}]`);

async function decide(action: 'accept' | 'reject', orderId: string): Promise<void> {
  const decided = await api(owner, A, 'POST', `/online_order/orders/${action}`, { id: orderId });
  expect(decided.status, JSON.stringify(decided.data)).toBe(200);
}

const row = (id: string) => shown(page).locator(`[data-testid=${LIST}-row][data-id="${id}"]`);
const statusOf = (orderId: string) => psql(`select status from online_order_order where id = '${orderId}'`);

async function tableStatus(tableId: string): Promise<string> {
  const table = await api<{ status: string }>(owner, A, 'GET', `/table/tables/detail?id=${tableId}`);
  expect(table.status, JSON.stringify(table.data)).toBe(200);
  return table.data.status;
}

/** The table's open check of Sales: its lines as «name×quantity», each sent to the kitchen or not. */
function checkOf(tableId: string): string {
  return psql(
    `select string_agg(l.name || '×' || l.quantity::int || ':' || (l.fired_at is not null), ',' order by l.position)
       from table_tablesession s join sale_orderline l on l.order_id = s.order_id
      where s.table_id = '${tableId}' and s.status = 'open' and l.removed_at is null`,
  );
}

test.beforeAll(async ({ browser }) => {
  ({ owner, page, zoneId } = await ownerWithOnlineOrders(browser, ZONE, turnedOn));
  productId = (await createProduct(owner, { name: DISH, sku: `E2E-ACCEPT-${RUN}`, price: 750 })).id;
  // A customer's phone: no session of the business.
  visitor = await browser.newContext({ viewport: THREE_SIZES[0] });
  phone = await visitor.newPage();
});

test.afterAll(async () => {
  try {
    await forgetTheRun(owner, { tables, productId, zoneId });
  } finally {
    await letOnlineOrdersGo(owner, turnedOn, visitor);
  }
});

test('ONLINE_ORDER-F05: the first order of a table waits in the bell, is accepted into its check; the next goes straight in', async () => {
  const patio = await table('904');
  const sent = await send(patio, 2);
  expect(sent.status).toBe('pending');
  expect(checkOf(patio)).toBe('');
  expect(await tableStatus(patio)).toBe('occupied');

  // The bell says so, and leads to the orders.
  await page.goto(`${A}/`);
  const counter = await serverCounter(owner, 'online_order.to_accept');
  expect(counter?.count).toBe(1);
  expect(counter?.title).toBe('1 order to accept');
  const featured = await featureNotice(page, '1 order to accept');
  await expectTheServersWords(featured, counter!);
  await noticeButton(featured, 'See the orders').click();
  await expect(page).toHaveURL(/\/online_order\/orders$/);
  await expect(row(sent.id)).toContainText(`Table 904 · ${ZONE}`);
  await expect(row(sent.id)).toContainText(`2× ${DISH}`);
  await expect(row(sent.id)).toContainText('€15.00');

  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-ACCEPT-${size.width}x${size.height}`);
  }
  await page.setViewportSize(THREE_SIZES[2]);

  // Accepted: the table's check opens with the dish, sent to the kitchen, and the order leaves the list.
  await rowAction(page, LIST, sent.id, 'accept');
  await expect(toasts(page).last()).toContainText('The order of table 904 is in its check and on its way to the kitchen.');
  await expect(row(sent.id)).toHaveCount(0);
  expect(statusOf(sent.id)).toBe('accepted');
  expect(checkOf(patio)).toBe(`${DISH}×2:true`);
  expect(await serverCounter(owner, 'online_order.to_accept')).toBeUndefined();

  // With its check open, the table's next order goes straight in and on to the kitchen.
  const next = await send(patio, 1);
  expect(next.status).toBe('accepted');
  expect(checkOf(patio)).toBe(`${DISH}×2:true,${DISH}×1:true`);
  await expect(shown(page).locator('[data-testid=online-order-orders-empty]')).toBeVisible();
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-ACCEPT-empty-desktop');
});

test('ONLINE_ORDER-F05: the order of another table is rejected once confirmed, and its table is free again', async () => {
  const corner = await table('905');
  const sent = await send(corner, 1);
  await page.goto(`${A}/online_order/orders`);
  await expect(row(sent.id)).toContainText(`Table 905 · ${ZONE}`);
  await rowAction(page, LIST, sent.id, 'reject');
  const confirm = page.locator('.ep-confirm-dialog').last();
  await expect(confirm).toContainText('Reject the order of table 905?');
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-REJECT-confirm-desktop');
  await confirm.getByRole('button', { name: 'Reject' }).click();
  await expect(toasts(page).last()).toContainText('The order of table 905 was rejected.');
  await expect(row(sent.id)).toHaveCount(0);
  expect(statusOf(sent.id)).toBe('rejected');
  expect(checkOf(corner)).toBe('');
  expect(await tableStatus(corner)).toBe('available');
});

test('ONLINE_ORDER-F06: the phone sees its order pending, and accepted by the staff without touching anything', async () => {
  const porch = await table('906');
  const orderId = await orderFromPage(await newTableCode(owner, porch), porch);
  await expect(sentOnPhone(orderId)).toHaveAttribute('data-status', 'pending');
  await expect(sentOnPhone(orderId)).toContainText(`1× ${DISH}`);
  await expect(sentOnPhone(orderId)).toContainText('€7.50');
  await expect(sentOnPhone(orderId)).toContainText('Pending');
  await expect(sentOnPhone(orderId)).toContainText('The restaurant will confirm it shortly.');
  for (const size of THREE_SIZES) {
    await phone.setViewportSize(size);
    await sentOnPhone(orderId).scrollIntoViewIfNeeded();
    await untilStill(phone);
    await capture(phone, `ONLINE-ORDER-STATUS-pending-${size.width}x${size.height}`);
  }
  await phone.setViewportSize(THREE_SIZES[0]);

  await decide('accept', orderId);
  await expect(sentOnPhone(orderId)).toHaveAttribute('data-status', 'accepted', BY_ITSELF);
  await expect(sentOnPhone(orderId)).toContainText('It is on the table’s check and on its way to the kitchen.');
  await untilStill(phone);
  await capture(phone, 'ONLINE-ORDER-STATUS-accepted-375x667');

  // Reloading the page keeps the orders this phone sent.
  await phone.reload();
  await expect(sentOnPhone(orderId)).toHaveAttribute('data-status', 'accepted');
});

test('ONLINE_ORDER-F06: an order the staff rejects reads rejected; a QR regenerated meanwhile shows no more orders', async () => {
  const corner = await table('907');
  const code = await newTableCode(owner, corner);
  const rejected = await orderFromPage(code, corner);
  await decide('reject', rejected);
  await expect(sentOnPhone(rejected)).toHaveAttribute('data-status', 'rejected', BY_ITSELF);
  await expect(sentOnPhone(rejected)).toContainText('The restaurant did not accept it. Ask the staff for help.');
  await untilStill(phone);
  await capture(phone, 'ONLINE-ORDER-STATUS-rejected-375x667');

  const waiting = await orderFromPage(code, corner);
  await expect(sentOnPhone(waiting)).toHaveAttribute('data-status', 'pending');
  await newTableCode(owner, corner);
  await expect(shown(phone).locator('[data-testid=oo-menu-not-active]')).toContainText(
    'This QR is no longer active',
    BY_ITSELF,
  );
  await expect(shown(phone)).not.toContainText(DISH);
  await untilStill(phone);
  await capture(phone, 'ONLINE-ORDER-STATUS-not-active-375x667');
});
