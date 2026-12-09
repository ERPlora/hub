// Where a table's check comes from, end to end in a browser: the check an accepted order from the customer's phone
// opens says «Online order» in its heading on the till, at each size, and its round reaches the kitchen to eat in; a
// check seated at the till keeps its origin when the table's next order goes into it; the kitchen card of an order
// accepted on its own says «Online order» and names no waiter. The run's tables, zone and dish are removed after it and
// its checks voided; their kitchen tickets stay, cancelled: Kitchen saves again the round of a check closed within the
// last day whose ticket is missing, so deleting them would not last.
// flow: ONLINE_ORDER-F08

import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { endPhoneRun, newTableCode, type PhoneRun, runTable, sendFromTable, startPhoneRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { checkAtEachSize, stamp, tillReady } from './sale-helpers';
import { THREE_SIZES } from './screen';

const RUN = stamp();
const ZONE = `e2e Porch ${RUN}`;
const SIZES = THREE_SIZES.map((size) => ({ ...size, label: `${size.width}x${size.height}` }));

let started: PhoneRun;

async function send(tableId: string) {
  const { owner, phone, run } = started;
  return sendFromTable(phone, await newTableCode(owner, tableId), { product_id: run.productId, quantity: 1 });
}

const checkOf = (tableId: string) =>
  psql(`select order_id from table_tablesession where table_id = '${tableId}' and status = 'open'`);
const autoAccept = async (on: boolean) => {
  const saved = await api(started.owner, A, 'POST', '/online_order/settings', { auto_accept: on });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
};
const kitchenTypesOf = (checkId: string) =>
  psql(`select string_agg(order_type, ',' order by round_no) from kitchen_ticket where order_id = '${checkId}'`);

/** The till with the check `checkId` on screen, as its address opens it. */
async function onTheTill(checkId: string): Promise<void> {
  const { page } = started;
  await page.setViewportSize(THREE_SIZES[2]);
  await page.goto(`${A}/sale/pos?order=${checkId}`);
  await tillReady(page);
}

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, ZONE, { name: `e2e Patatas ${RUN}`, sku: `E2E-ORIGIN-${RUN}`, price: 450 });
});

test.afterAll(async () => {
  await endPhoneRun(started);
});

test('ONLINE_ORDER-F08: the check an accepted order opens says «Online order» on the till, and its round is to eat in', async () => {
  const { owner, page } = started;
  const porch = await runTable(started, '911');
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
  const { owner, page } = started;
  const corner = await runTable(started, '912');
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

test('ONLINE_ORDER-F08: the kitchen card of an order accepted on its own says «Online order» and names no waiter', async () => {
  const { page } = started;
  await autoAccept(true);
  try {
    const terrace = await runTable(started, '913');
    expect((await send(terrace)).status).toBe('accepted');
    const checkId = checkOf(terrace);
    relayPass();
    const ticketId = psql(`select id from kitchen_ticket where order_id = '${checkId}'`);
    expect(ticketId).not.toBe('');

    await page.goto(`${A}/kitchen/display`);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      const card = shown(page).locator(`[data-testid=kitchen-card-${ticketId}]`);
      await expect(card.locator(`[data-testid=kitchen-card-${ticketId}-label]`)).toHaveText('Table 913');
      await expect(card.locator(`[data-testid=kitchen-card-${ticketId}-online]`)).toHaveText('Online order');
      await expect(card.locator(`[data-testid=kitchen-card-${ticketId}-waiter]`)).toHaveCount(0);
      await capture(page, `ONLINE-ORDER-KITCHEN-CARD-${size.label}`);
    }
  } finally {
    await autoAccept(false);
  }
});
