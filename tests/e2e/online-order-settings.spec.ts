// The settings of Online orders end to end in a browser: the owner turns on «Accept orders automatically» on the
// Settings screen, at each size, and the first order of a table without a check opens its check on its own, with no
// waiter, and reaches the kitchen to eat in; with «Order only within opening hours» on and the business closed today (a
// special day of Schedules), the table's page still shows the menu, says orders are not taken now and keeps «Send
// order» off. The run's settings and special day are undone after it, and its tables, zone and dish removed; their
// kitchen tickets stay, cancelled, as Kitchen keeps them.
// flow: ONLINE_ORDER-F07

import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { expectApart } from './gaps';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import {
  addDishAndOpenTheOrder,
  endPhoneRun,
  newTableCode,
  type PhoneRun,
  runTable,
  sendFromTable,
  startPhoneRun,
} from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';

const RUN = stamp();

let started: PhoneRun;
/** The special day that closes the business today, gone after the run. */
let closedToday = '';

async function settings(values: { auto_accept?: boolean; only_when_open?: boolean }): Promise<void> {
  const saved = await api(started.owner, A, 'POST', '/online_order/settings', values);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Patio ${RUN}`, { name: `e2e Pimientos ${RUN}`, sku: `E2E-SETTINGS-${RUN}`, price: 550 });
});

test.afterAll(async () => {
  try {
    await settings({ auto_accept: false, only_when_open: false });
    if (closedToday) await api(started.owner, A, 'POST', '/schedule/special_days/delete', { id: closedToday });
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F07: with orders accepted automatically, a table’s first order opens its check on its own', async () => {
  const { owner, page, phone, run } = started;
  await page.goto(`${A}/online_order/settings`);
  await capturedAtEachSize(page, 'ONLINE-ORDER-SETTINGS', 'online-order-settings');
  await shown(page).locator('[data-testid=online-order-settings-auto_accept]').click();
  await shown(page).locator('[data-testid=online-order-settings-save]').click();
  await expect(shown(page).locator('[data-testid=online-order-settings-saved]')).toContainText('Settings saved.');

  const patio = await runTable(started, '931');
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
  const { owner, phone, run } = started;
  await settings({ auto_accept: false, only_when_open: true });
  const today = await api<{ today: string }>(owner, A, 'GET', '/schedule/is_open');
  expect(today.status, JSON.stringify(today.data)).toBe(200);
  const closed = await api<{ id: string }>(owner, A, 'POST', '/schedule/special_days', {
    date: today.data.today,
    name: `e2e Cerrado ${RUN}`,
    is_closed: true,
  });
  expect(closed.status, JSON.stringify(closed.data)).toBe(201);
  closedToday = closed.data.id;

  const code = await newTableCode(owner, await runTable(started, '932'));
  await phone.goto(`${A}/p/a/order/${code}`);
  await expect(shown(phone).locator('[data-testid=oo-menu-closed]')).toContainText('Orders are not being taken right now');
  await expectApart(shown(phone).locator('[data-testid=oo-menu-closed]'), 'orders closed');
  await capturedAtEachSize(phone, 'ONLINE-ORDER-CLOSED', 'oo-menu-closed');
  await addDishAndOpenTheOrder(phone, run.productId);
  await expect(phone.locator('[data-testid=oo-order-closed]').last()).toBeVisible();
  await expect(phone.locator('[data-testid=oo-order-sheet-submit]').last()).toHaveJSProperty('disabled', true);
  expect(psql(`select count(*) from online_order_order where table_id = '${run.tables[1]}'`)).toBe('0');
});
