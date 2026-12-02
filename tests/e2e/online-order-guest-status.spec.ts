// What the customer sees of their order on the table's page, end to end in a browser: a phone without a session sends
// an order from a table without an open check and sees it pending under «Your orders»; once the staff accepts it, the
// page says so by itself, and reloading keeps it. The order of another table, rejected by the staff, reads rejected,
// and a QR regenerated while an order waits stops showing the orders. The run's tables, zone, dish and checks are
// removed after it.
// flow: ONLINE_ORDER-F06

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { A, api, capture, psql, shown, untilStill } from './helpers';
import { createProduct } from './inventory-helpers';
import { forgetOnlineOrdersOf, letOnlineOrdersGo, newTableCode, ownerWithOnlineOrders } from './online-order-helpers';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';

const RUN = stamp();
const ZONE = `e2e Porch ${RUN}`;
const DISH = `e2e Croquettes ${RUN}`;
/** The page reads a pending order again every 10 seconds: one read, with room. */
const BY_ITSELF = { timeout: 25_000 };

let owner: BrowserContext;
let visitor: BrowserContext;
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

const sent = (orderId: string) => shown(phone).locator(`[data-testid=oo-sent-order-${orderId}]`);

async function decide(action: 'accept' | 'reject', orderId: string): Promise<void> {
  const decided = await api(owner, A, 'POST', `/online_order/orders/${action}`, { id: orderId });
  expect(decided.status, JSON.stringify(decided.data)).toBe(200);
}

test.beforeAll(async ({ browser }) => {
  ({ owner, zoneId } = await ownerWithOnlineOrders(browser, ZONE, turnedOn));
  productId = (await createProduct(owner, { name: DISH, sku: `E2E-STATUS-${RUN}`, price: 750 })).id;
  // A customer's phone: no session of the business.
  visitor = await browser.newContext({ viewport: THREE_SIZES[0] });
  phone = await visitor.newPage();
});

test.afterAll(async () => {
  try {
    for (const tableId of tables) {
      const open = psql(`select order_id from table_tablesession where table_id = '${tableId}' and status = 'open'`);
      if (open) await api(owner, A, 'POST', '/sale/orders/void', { order_id: open, reason: 'e2e' });
      forgetOnlineOrdersOf(tableId);
      await api(owner, A, 'POST', '/table/tables/delete', { id: tableId });
    }
    if (productId) await api(owner, A, 'POST', '/inventory/products/delete', { id: productId });
    if (zoneId) await api(owner, A, 'POST', '/table/zones/delete', { id: zoneId });
  } finally {
    await letOnlineOrdersGo(owner, turnedOn, visitor);
  }
});

test('ONLINE_ORDER-F06: the phone sees its order pending, and accepted by the staff without touching anything', async () => {
  const porch = await table('906');
  const orderId = await orderFromPage(await newTableCode(owner, porch), porch);
  await expect(sent(orderId)).toHaveAttribute('data-status', 'pending');
  await expect(sent(orderId)).toContainText(`1× ${DISH}`);
  await expect(sent(orderId)).toContainText('€7.50');
  await expect(sent(orderId)).toContainText('Pending');
  await expect(sent(orderId)).toContainText('The restaurant will confirm it shortly.');
  for (const size of THREE_SIZES) {
    await phone.setViewportSize(size);
    await sent(orderId).scrollIntoViewIfNeeded();
    await untilStill(phone);
    await capture(phone, `ONLINE-ORDER-STATUS-pending-${size.width}x${size.height}`);
  }
  await phone.setViewportSize(THREE_SIZES[0]);

  await decide('accept', orderId);
  await expect(sent(orderId)).toHaveAttribute('data-status', 'accepted', BY_ITSELF);
  await expect(sent(orderId)).toContainText('It is on the table’s check and on its way to the kitchen.');
  await untilStill(phone);
  await capture(phone, 'ONLINE-ORDER-STATUS-accepted-375x667');

  // Reloading the page keeps the orders this phone sent.
  await phone.reload();
  await expect(sent(orderId)).toHaveAttribute('data-status', 'accepted');
});

test('ONLINE_ORDER-F06: an order the staff rejects reads rejected; a QR regenerated meanwhile shows no more orders', async () => {
  const corner = await table('907');
  const code = await newTableCode(owner, corner);
  const rejected = await orderFromPage(code, corner);
  await decide('reject', rejected);
  await expect(sent(rejected)).toHaveAttribute('data-status', 'rejected', BY_ITSELF);
  await expect(sent(rejected)).toContainText('The restaurant did not accept it. Ask the staff for help.');
  await untilStill(phone);
  await capture(phone, 'ONLINE-ORDER-STATUS-rejected-375x667');

  const waiting = await orderFromPage(code, corner);
  await expect(sent(waiting)).toHaveAttribute('data-status', 'pending');
  await newTableCode(owner, corner);
  await expect(shown(phone).locator('[data-testid=oo-menu-not-active]')).toContainText(
    'This QR is no longer active',
    BY_ITSELF,
  );
  await expect(shown(phone)).not.toContainText(DISH);
  await untilStill(phone);
  await capture(phone, 'ONLINE-ORDER-STATUS-not-active-375x667');
});
