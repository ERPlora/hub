// Ordering ahead for pickup end to end in a browser: a customer without a session opens the business's pickup address
// on their phone, sees the same menu with «Pickup» above it, adds the run's dish and writes their name, phone and a
// pickup time today. Sent without a name nor a time, each field says it is required, the time with the same words as the
// name, and nothing is saved. A time already passed is refused under its field and nothing is saved; a later one sends the
// order, which shows as pending on the phone and waits in the staff's Orders with the customer's name and phone,
// without a table. The business takes orders ahead for pickup and is open all day today for the run (a special day of
// Schedules), both undone after it, and the run's order, card, dish and zone are removed.
// flow: ONLINE_ORDER-F09
import { expect, test } from '@playwright/test';

import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { pickTime } from './date-time-fields';
import {
  addDishAndOpenTheOrder,
  endPhoneRun,
  forgetThePickups,
  openTodayForPickup,
  type PhoneRun,
  sendPickup,
  sentAs,
  startPhoneRun,
} from './online-order-helpers';
import { stamp } from './sale-helpers';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';

const RUN = stamp();
const NAME = `e2e Ana ${RUN}`;
const CARDS = `select id from customer_customer where name = '${NAME}'`;
const ORDERS = `select id from online_order_order where customer_id in (${CARDS})`;

let started: PhoneRun;
let openToday = '';
/** Half an hour from now on the business's clock, on the picker's five minutes; empty past the day's end. */
let later = '';

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Recoger ${RUN}`, { name: `e2e Bravas ${RUN}`, sku: `E2E-PICKUP-${RUN}`, price: 550 });
  ({ openToday, later } = await openTodayForPickup(started.owner, `e2e Abierto ${RUN}`));
});

test.afterAll(async () => {
  try {
    await forgetThePickups(started.owner, NAME, openToday);
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F09: a customer orders ahead for pickup and the order waits in Orders with who ordered it', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { page, phone, run } = started;
  await phone.goto(`${A}/p/a/order`);
  await expect(shown(phone).locator('[data-testid=oo-menu-table]')).toHaveText('Pickup');
  await capturedAtEachSize(phone, 'ONLINE-ORDER-PICKUP', `oo-menu-dish-${run.productId}`);
  await phone.setViewportSize({ width: 375, height: 667 });

  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
  for (const field of ['oo-pickup-name', 'oo-pickup-time']) {
    await expect(sheet.locator(`[data-testid=${field}]`)).toContainText('This field is required.');
  }
  expect(psql("select count(*) from online_order_order where channel = 'takeaway' and created_at > now() - interval '1 minute'")).toBe('0');
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await phone.setViewportSize(size);
    await sheet.locator('[data-testid=oo-pickup-time]').scrollIntoViewIfNeeded();
    await expect(sheet.locator('[data-testid=oo-pickup-time]')).toBeVisible();
    await capturedFitting(phone, `ONLINE-ORDER-PICKUP-REQUIRED-${label}`, label);
  }
  await phone.setViewportSize({ width: 375, height: 667 });

  await sendPickup(phone, sheet, NAME, '00:00');
  await expect(sheet.locator('[data-testid=oo-pickup-time]')).toContainText('That time has already passed');
  expect(psql(`select count(*) from (${ORDERS}) sent`)).toBe('0');
  // The order is a sheet over the page: captured at each size with its fields on view.
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await phone.setViewportSize(size);
    await expect(sheet.locator('[data-testid=oo-pickup-time]')).toBeVisible();
    await capturedFitting(phone, `ONLINE-ORDER-PICKUP-ORDER-${label}`, label);
  }
  await phone.setViewportSize({ width: 375, height: 667 });

  await pickTime(phone, sheet.locator('[data-testid=oo-pickup-time]'), later);
  await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
  await sentAs(phone, 'pending');
  expect(psql(`select channel || ' ' || coalesce(table_id::text, 'no table') || ' ' || status from online_order_order where id in (${ORDERS})`)).toBe(
    'takeaway no table pending',
  );

  await page.goto(`${A}/online_order/orders`);
  const orderId = psql(ORDERS);
  const row = shown(page).locator(`[data-testid=online-order-orders-row][data-id="${orderId}"]`);
  await expect(row).toContainText(`${NAME} · +34 600 111 222`);
  await expect(row).toContainText('Pickup ·');
  await capturedAtEachSize(page, 'ONLINE-ORDER-PICKUP-ORDERS', 'online-order-orders-row');
  await saveSessionForTheSweep(started.owner);
});
