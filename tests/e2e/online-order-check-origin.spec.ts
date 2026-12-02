// Where a table's check comes from, end to end in a browser: the check an accepted order from the customer's phone
// opens says «Online order» in its heading on the till, at each size, and its round reaches the kitchen to eat in; a
// check seated at the till keeps its origin when the table's next order goes into it. The run's tables, zone, dish,
// checks and kitchen tickets are removed after it.
// flow: ONLINE_ORDER-F08

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { A, api, capture, psql, shown, turnOnMissing } from './helpers';
import { createProduct } from './inventory-helpers';
import { forgetOnlineOrdersOf, letOnlineOrdersGo, newTableCode, ownerWithOnlineOrders, sendFromTable } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { checkAtEachSize, drawerOff, restoreDrawer, stamp, tillReady } from './sale-helpers';
import { THREE_SIZES } from './screen';

const RUN = stamp();
const ZONE = `e2e Porch ${RUN}`;
const DISH = `e2e Patatas ${RUN}`;
const SIZES = THREE_SIZES.map((size) => ({ ...size, label: `${size.width}x${size.height}` }));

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

async function send(tableId: string) {
  return sendFromTable(phone, await newTableCode(owner, tableId), { product_id: productId, quantity: 1 });
}

const checkOf = (tableId: string) =>
  psql(`select order_id from table_tablesession where table_id = '${tableId}' and status = 'open'`);
const kitchenTypesOf = (checkId: string) =>
  psql(`select string_agg(order_type, ',' order by round_no) from kitchen_ticket where order_id = '${checkId}'`);

/** The till with the check `checkId` on screen, as its address opens it. */
async function onTheTill(checkId: string): Promise<void> {
  await page.setViewportSize(THREE_SIZES[2]);
  await page.goto(`${A}/sale/pos?order=${checkId}`);
  await tillReady(page);
}

test.beforeAll(async ({ browser }) => {
  ({ owner, page, zoneId } = await ownerWithOnlineOrders(browser, ZONE, turnedOn));
  await turnOnMissing(owner, A, ['kitchen'], turnedOn);
  await drawerOff(owner);
  productId = (await createProduct(owner, { name: DISH, sku: `E2E-ORIGIN-${RUN}`, price: 450 })).id;
  visitor = await browser.newContext({ viewport: THREE_SIZES[0] });
  phone = await visitor.newPage();
});

test.afterAll(async () => {
  try {
    for (const tableId of tables) {
      const open = checkOf(tableId);
      if (open) await api(owner, A, 'POST', '/sale/orders/void', { order_id: open, reason: 'e2e' });
      const tickets = `select t.id from kitchen_ticket t join table_tablesession s on s.order_id = t.order_id where s.table_id = '${tableId}'`;
      psql(`delete from kitchen_logentry where ticket_id in (${tickets})`);
      psql(`delete from kitchen_ticketitem where ticket_id in (${tickets})`);
      psql(`delete from kitchen_ticket where id in (${tickets})`);
      forgetOnlineOrdersOf(tableId);
      await api(owner, A, 'POST', '/table/tables/delete', { id: tableId });
    }
    if (productId) await api(owner, A, 'POST', '/inventory/products/delete', { id: productId });
    if (zoneId) await api(owner, A, 'POST', '/table/zones/delete', { id: zoneId });
  } finally {
    restoreDrawer();
    await letOnlineOrdersGo(owner, turnedOn, visitor);
  }
});

test('ONLINE_ORDER-F08: the check an accepted order opens says «Online order» on the till, and its round is to eat in', async () => {
  const porch = await table('911');
  const sent = await send(porch);
  const accepted = await api(owner, A, 'POST', '/online_order/orders/accept', { id: sent.id });
  expect(accepted.status, JSON.stringify(accepted.data)).toBe(200);
  const checkId = checkOf(porch);
  expect(checkId).not.toBe('');
  relayPass();
  expect(kitchenTypesOf(checkId)).toBe('dine_in');

  await onTheTill(checkId);
  await checkAtEachSize(page, SIZES, async (label) => {
    const heading = shown(page).locator('.pos-heading');
    await expect(heading.locator('[data-testid=pos-table-chip]')).toHaveText('Table 911');
    await expect(heading.locator('[data-testid=pos-online-chip]')).toHaveText('Online order');
    await capture(page, `ONLINE-ORDER-CHECK-ORIGIN-${label}`);
  });
});

test('ONLINE_ORDER-F08: a check seated at the till keeps its origin when the table orders from the phone', async () => {
  const corner = await table('912');
  const seated = await api<{ order_id: string }>(owner, A, 'POST', '/table/sessions/open', { table_id: corner });
  expect(seated.status, JSON.stringify(seated.data)).toBe(201);
  expect((await send(corner)).status).toBe('accepted');
  relayPass();
  expect(kitchenTypesOf(seated.data.order_id)).toBe('dine_in');

  await onTheTill(seated.data.order_id);
  const heading = shown(page).locator('.pos-heading');
  await expect(heading.locator('[data-testid=pos-table-chip]')).toHaveText('Table 912');
  await expect(heading.locator('[data-testid=pos-online-chip]')).toHaveCount(0);
});
