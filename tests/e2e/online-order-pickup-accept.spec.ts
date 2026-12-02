// Accepting a pickup order end to end in a browser: a customer without a session orders ahead for pickup from the
// business's pickup address on their phone; in Orders the staff accepts it without being asked, and a takeaway check of
// Sales opens titled with the customer's name and the pickup time, as an online order and with the customer on it. Its
// round reaches the kitchen as takeaway, the till shows the check with its origin and its customer at each size, and
// the phone shows the order accepted by itself. The business is open all day today for the run (a special day of
// Schedules), undone after it; the run's check is voided, and its order, card, dish and zone removed.
// flow: ONLINE_ORDER-F10, ONLINE_ORDER-F11
import { expect, test } from '@playwright/test';

import { cardDeletes } from './customer-helpers';
import { pickTime } from './date-time-fields';
import { A, api, capture, psql, saveSessionForTheSweep, shown, untilStill } from './helpers';
import { addDishAndOpenTheOrder, endPhoneRun, type PhoneRun, startPhoneRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { checkAtEachSize, stamp, tillReady } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { toasts } from './toast-helpers';

const RUN = stamp();
const NAME = `e2e Ana ${RUN}`;
const CARDS = `select id from customer_customer where name = '${NAME}'`;
const ORDERS = `select id from online_order_order where customer_id in (${CARDS})`;
const LIST = 'online-order-orders';
const SIZES = THREE_SIZES.map((size) => ({ ...size, label: `${size.width}x${size.height}` }));
/** The page reads a pending order again every 10 seconds: one read, with room. */
const BY_ITSELF = { timeout: 25_000 };

let started: PhoneRun;
let openToday = '';
/** Half an hour from now on the business's clock, on the picker's five minutes; empty past the day's end. */
let later = '';
let checkId = '';

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Llevar ${RUN}`, { name: `e2e Bravas ${RUN}`, sku: `E2E-TAKEAWAY-${RUN}`, price: 550 });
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
    if (checkId) expect((await api(started.owner, A, 'POST', '/sale/orders/void_ordered', { order_id: checkId })).status).toBe(200);
    relayPass();
    psql(`delete from online_order_orderline where order_id in (${ORDERS}); delete from online_order_order where id in (${ORDERS})`);
    psql(cardDeletes(CARDS).join('; '));
    if (openToday) await api(started.owner, A, 'POST', '/schedule/special_days/delete', { id: openToday });
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F10, F11: a pickup order accepted opens its takeaway check with the customer, and the phone sees it', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { page, phone, run } = started;
  await phone.setViewportSize(THREE_SIZES[2]);
  await phone.goto(`${A}/p/a/order`);
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  await sheet.locator('[data-testid=oo-pickup-name] input').fill(NAME);
  await sheet.locator('[data-testid=oo-pickup-phone] input').fill('600 111 222');
  await pickTime(phone, sheet.locator('[data-testid=oo-pickup-time]'), later);
  await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
  const sent = shown(phone).locator('[data-testid^=oo-sent-order-]');
  await expect(sent).toHaveAttribute('data-status', 'pending');
  const orderId = psql(ORDERS);

  // Orders offers Accept on the pickup order too.
  await page.goto(`${A}/online_order/orders`);
  const row = shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);
  await expect(row).toContainText(NAME);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-PICKUP-ACCEPT-${size.width}x${size.height}`);
  }
  await rowAction(page, LIST, orderId, 'accept');
  await expect(toasts(page).last()).toContainText(`${NAME}’s pickup order is on its way to the kitchen.`);
  await expect(row).toHaveCount(0);

  // A takeaway check of its own: titled with who picks it up and when, an online order's, with the customer on it.
  const title = `${NAME} · ${later}`;
  checkId = psql(`select id from sale_order where label = '${title}' and status = 'open'`);
  expect(checkId).not.toBe('');
  expect(psql(`select source from sale_order where id = '${checkId}'`)).toBe('online');
  expect(psql(`select customer_id from customer_orderlink where order_id = '${checkId}'`)).toBe(psql(CARDS));
  expect(psql(`select status from online_order_order where id = '${orderId}'`)).toBe('accepted');
  relayPass();
  expect(psql(`select order_type || ' ' || label from kitchen_ticket where order_id = '${checkId}'`)).toBe(`takeaway ${title}`);

  // The phone sees it accepted without touching anything.
  await expect(sent).toHaveAttribute('data-status', 'accepted', BY_ITSELF);
  await expect(sent).toContainText('It is on its way to the kitchen. You pay when you pick it up.');
  for (const size of THREE_SIZES) {
    await phone.setViewportSize(size);
    await untilStill(phone);
    await capture(phone, `ONLINE-ORDER-PICKUP-ACCEPTED-${size.width}x${size.height}`);
  }

  // At the till, the check says it is an online order and whose it is.
  await page.goto(`${A}/sale/pos?order=${checkId}`);
  await tillReady(page);
  await checkAtEachSize(page, SIZES, async (label) => {
    const heading = shown(page).locator('.pos-heading');
    await expect(heading.locator('[data-testid=pos-online-chip]')).toHaveText('Online order');
    await expect(heading.locator('[data-testid=pos-customer-chip]')).toContainText(NAME);
    await capture(page, `ONLINE-ORDER-PICKUP-CHECK-${label}`);
  });
  await saveSessionForTheSweep(started.owner);
});
