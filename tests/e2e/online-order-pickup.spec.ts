// Ordering ahead for pickup end to end in a browser: a customer without a session opens the business's pickup address
// on their phone, sees the same menu with «Pickup» above it, adds the run's dish and writes their name, phone and a
// pickup time today. A time already passed is refused under its field and nothing is saved; a later one sends the
// order, which shows as pending on the phone and waits in the staff's Orders with the customer's name and phone,
// without a table. The business is open all day today for the run (a special day of Schedules), undone after it, and
// the run's order, card, dish and zone are removed.
// flow: ONLINE_ORDER-F09
import { expect, test } from '@playwright/test';

import { cardDeletes } from './customer-helpers';
import { pickTime } from './date-time-fields';
import { A, api, psql, saveSessionForTheSweep, shown } from './helpers';
import { endPhoneRun, type PhoneRun, startPhoneRun } from './online-order-helpers';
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
  const clock = await api<{ today: string; current_time: string }>(started.owner, A, 'GET', '/schedule/is_open');
  expect(clock.status, JSON.stringify(clock.data)).toBe(200);
  const [hours, minutes] = clock.data.current_time.split(':').map(Number);
  const at = Math.ceil((hours * 60 + minutes + 30) / 5) * 5;
  later = at < 24 * 60 ? `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}` : '';
  const open = await api<{ id: string }>(started.owner, A, 'POST', '/schedule/special_days', {
    date: clock.data.today,
    name: `e2e Abierto ${RUN}`,
    is_closed: false,
    intervals: [{ open_time: '00:00', close_time: '00:00' }],
  });
  expect(open.status, JSON.stringify(open.data)).toBe(201);
  openToday = open.data.id;
});

test.afterAll(async () => {
  try {
    psql(`delete from online_order_orderline where order_id in (${ORDERS}); delete from online_order_order where id in (${ORDERS})`);
    psql(cardDeletes(CARDS).join('; '));
    if (openToday) await api(started.owner, A, 'POST', '/schedule/special_days/delete', { id: openToday });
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

  await shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`).click();
  // The dish's card and the order are sheets over the page.
  await phone.locator('[data-testid=oo-menu-sheet-submit]').last().click();
  await phone.locator('[data-testid=oo-order-view]').click();
  const sheet = phone.locator('[data-testid=oo-order-sheet]').last();
  await sheet.locator('[data-testid=oo-pickup-name] input').fill(NAME);
  await sheet.locator('[data-testid=oo-pickup-phone] input').fill('600 111 222');
  await pickTime(phone, sheet.locator('[data-testid=oo-pickup-time]'), '00:00');
  await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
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
  const sent = shown(phone).locator('[data-testid^=oo-sent-order-]');
  await expect(sent).toHaveAttribute('data-status', 'pending');
  expect(psql(`select channel || ' ' || coalesce(table_id::text, 'no table') || ' ' || status from online_order_order where id in (${ORDERS})`)).toBe(
    'takeaway no table pending',
  );

  await page.goto(`${A}/online_order/orders`);
  const orderId = psql(ORDERS);
  const row = shown(page).locator(`[data-testid=online-order-orders-row][data-id="${orderId}"]`);
  await expect(row).toContainText(`${NAME} · +34600111222`);
  await expect(row).toContainText('Pickup ·');
  await capturedAtEachSize(page, 'ONLINE-ORDER-PICKUP-ORDERS', 'online-order-orders-row');
  await saveSessionForTheSweep(started.owner);
});
