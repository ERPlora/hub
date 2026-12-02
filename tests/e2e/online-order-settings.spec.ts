// The settings of Online orders end to end in a browser: the owner turns on «Accept orders automatically» on the
// Settings screen, at each size, and the first order of a table without a check opens its check on its own, with no
// waiter, and reaches the kitchen to eat in; with «Order only within opening hours» on and the business closed today (a
// special day of Schedules), the table's page still shows the menu, says orders are not taken now and keeps «Send
// order» off. The run's settings and special day are undone after it, and its tables, zone and dish removed; their
// kitchen tickets stay, cancelled, as Kitchen keeps them.
// flow: ONLINE_ORDER-F07

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { A, api, psql, shown, turnOnMissing } from './helpers';
import { createProduct } from './inventory-helpers';
import { forgetTheRun, letOnlineOrdersGo, newTable, newTableCode, ownerWithOnlineOrders, sendFromTable } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { capturedAtEachSize, THREE_SIZES } from './screen';

const RUN = stamp();
const ZONE = `e2e Patio ${RUN}`;
const DISH = `e2e Pimientos ${RUN}`;

let owner: BrowserContext;
let visitor: BrowserContext;
let page: Page;
let phone: Page;
/** What the run made and turned on, gone after it. */
const run = { tables: [] as string[], turnedOn: [] as string[], zoneId: '', productId: '', specialDayId: '' };

async function table(number: string): Promise<string> {
  const id = await newTable(owner, run.zoneId, number);
  run.tables.push(id);
  return id;
}

async function settings(values: { auto_accept?: boolean; only_when_open?: boolean }): Promise<void> {
  const saved = await api(owner, A, 'POST', '/online_order/settings', values);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

test.beforeAll(async ({ browser }) => {
  ({ owner, page, zoneId: run.zoneId } = await ownerWithOnlineOrders(browser, ZONE, run.turnedOn));
  await turnOnMissing(owner, A, ['kitchen'], run.turnedOn);
  await drawerOff(owner);
  run.productId = (await createProduct(owner, { name: DISH, sku: `E2E-SETTINGS-${RUN}`, price: 550 })).id;
  visitor = await browser.newContext({ viewport: THREE_SIZES[0] });
  phone = await visitor.newPage();
});

test.afterAll(async () => {
  try {
    await settings({ auto_accept: false, only_when_open: false });
    if (run.specialDayId) await api(owner, A, 'POST', '/schedule/special_days/delete', { id: run.specialDayId });
    await forgetTheRun(owner, run);
  } finally {
    restoreDrawer();
    await letOnlineOrdersGo(owner, run.turnedOn, visitor);
  }
});

test('ONLINE_ORDER-F07: with orders accepted automatically, a table’s first order opens its check on its own', async () => {
  await page.goto(`${A}/online_order/settings`);
  await capturedAtEachSize(page, 'ONLINE-ORDER-SETTINGS', 'online-order-settings');
  await shown(page).locator('[data-testid=online-order-settings-auto_accept]').click();
  await shown(page).locator('[data-testid=online-order-settings-save]').click();
  await expect(shown(page).locator('[data-testid=online-order-settings-saved]')).toContainText('Settings saved.');

  const patio = await table('931');
  const sent = await sendFromTable(phone, await newTableCode(owner, patio), { product_id: run.productId, quantity: 2 });
  expect(sent.status).toBe('accepted');
  const session = `from table_tablesession where table_id = '${patio}' and status = 'open'`;
  const checkId = psql(`select order_id ${session}`);
  expect(checkId).not.toBe('');
  // Nobody of the staff seated it: the floor plan names no waiter.
  expect(psql(`select waiter_name ${session}`)).toBe('');
  expect(psql(`select source from sale_order where id = '${checkId}'`)).toBe('online');
  relayPass();
  expect(psql(`select string_agg(order_type, ',') from kitchen_ticket where order_id = '${checkId}'`)).toBe('dine_in');
});

test('ONLINE_ORDER-F07: outside the opening hours the table’s page shows the menu but lets nothing be sent', async () => {
  await settings({ auto_accept: false, only_when_open: true });
  const today = await api<{ today: string }>(owner, A, 'GET', '/schedule/is_open');
  expect(today.status, JSON.stringify(today.data)).toBe(200);
  const closed = await api<{ id: string }>(owner, A, 'POST', '/schedule/special_days', {
    date: today.data.today,
    name: `e2e Cerrado ${RUN}`,
    is_closed: true,
  });
  expect(closed.status, JSON.stringify(closed.data)).toBe(201);
  run.specialDayId = closed.data.id;

  const code = await newTableCode(owner, await table('932'));
  await phone.goto(`${A}/p/a/order/${code}`);
  await expect(shown(phone).locator('[data-testid=oo-menu-closed]')).toContainText('Orders are not being taken right now');
  await capturedAtEachSize(phone, 'ONLINE-ORDER-CLOSED', 'oo-menu-closed');
  await shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`).click();
  // The dish's card and the order are sheets over the page.
  await phone.locator('[data-testid=oo-menu-sheet-submit]').last().click();
  await phone.locator('[data-testid=oo-order-view]').click();
  await expect(phone.locator('[data-testid=oo-order-closed]').last()).toBeVisible();
  await expect(phone.locator('[data-testid=oo-order-sheet-submit]').last()).toHaveJSProperty('disabled', true);
  expect(psql(`select count(*) from online_order_order where table_id = '${run.tables[1]}'`)).toBe('0');
});
