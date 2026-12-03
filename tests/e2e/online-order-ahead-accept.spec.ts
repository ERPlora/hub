// Accepting an order ahead end to end in a browser. A customer without a session orders from the business's order-ahead
// address on their phone: for pickup, through the page; for delivery, to a postal code of the run's own delivery zone,
// through the page's public door. In Orders the staff accepts it without being asked, and a check of Sales of its own
// opens titled with the customer's name and the time, as an online order and with the customer on it; its round reaches
// the kitchen as what it is ordered for, and the till shows the check with its origin and its customer at each size.
// The pickup one's phone sees it accepted by itself; the delivery one's check ends in the delivery line, with where it
// goes and the phone in its note. The business is open all day today for the run (a special day of Schedules), undone
// after it; the run's checks are voided, and its orders, cards, dish, table zone and delivery zone removed.
// flow: ONLINE_ORDER-F10, ONLINE_ORDER-F11, ONLINE_ORDER-F15
import { expect, type Locator, type Page, test } from '@playwright/test';

import { A, api, capture, psql, saveSessionForTheSweep, shown, untilStill } from './helpers';
import {
  addDishAndOpenTheOrder,
  deliveryOrders,
  endPhoneRun,
  forgetThePickups,
  openTodayForPickup,
  type PhoneRun,
  sendDelivery,
  sendPickup,
  sentAs,
  startPhoneRun,
} from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { checkAtEachSize, stamp, tillReady } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { toasts } from './toast-helpers';

const RUN = stamp();
const PICKUP_NAME = `e2e Ana ${RUN}`;
const DELIVERY_NAME = `e2e Bea ${RUN}`;
const ADDRESS = 'Calle Mayor 3, 2.º B';
const POSTAL_CODE = `Z${RUN.slice(-8)}`;
const LIST = 'online-order-orders';
const SIZES = THREE_SIZES.map((size) => ({ ...size, label: `${size.width}x${size.height}` }));
/** The page reads a pending order again every 10 seconds: one read, with room. */
const BY_ITSELF = { timeout: 25_000 };

let started: PhoneRun;
let openToday = '';
/** Half an hour from now on the business's clock, on the picker's five minutes; empty past the day's end. */
let later = '';
let deliveryZone = '';
const checks: string[] = [];

const cardsNamed = (name: string) => `select id from customer_customer where name = '${name}'`;

/** The one order of the cards named `name`, waiting in Orders: its row, once it shows `says`. */
async function waitingRow(page: Page, name: string, says: string): Promise<{ orderId: string; row: Locator }> {
  const orderId = psql(`select id from online_order_order where customer_id in (${cardsNamed(name)})`);
  await page.goto(`${A}/online_order/orders`);
  const row = shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);
  await expect(row).toContainText(says);
  return { orderId, row };
}

/** The open check `title` that accepting the order `orderId` of the cards named `name` opened: an online order's, with
 *  the customer on it, and its round in the kitchen as `orderType`. Its id, voided after the run. */
function acceptedCheck(title: string, name: string, orderId: string, orderType: string): string {
  const checkId = psql(`select id from sale_order where label = '${title}' and status = 'open'`);
  expect(checkId).not.toBe('');
  checks.push(checkId);
  expect(psql(`select source from sale_order where id = '${checkId}'`)).toBe('online');
  expect(psql(`select customer_id from customer_orderlink where order_id = '${checkId}'`)).toBe(psql(cardsNamed(name)));
  expect(psql(`select status from online_order_order where id = '${orderId}'`)).toBe('accepted');
  relayPass();
  expect(psql(`select order_type || ' ' || label from kitchen_ticket where order_id = '${checkId}'`)).toBe(`${orderType} ${title}`);
  return checkId;
}

/** `page` captured as `name` at each of the three sizes, once still. */
async function atEachSize(page: Page, name: string): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
}

/** At the till, the check `checkId` says it is an online order and whose it is, and whatever `more` looks for, at each
 *  size. */
async function tillShows(page: Page, checkId: string, name: string, shot: string, more = async () => {}): Promise<void> {
  await page.goto(`${A}/sale/pos?order=${checkId}`);
  await tillReady(page);
  await checkAtEachSize(page, SIZES, async (label) => {
    const heading = shown(page).locator('.pos-heading');
    await expect(heading.locator('[data-testid=pos-online-chip]')).toHaveText('Online order');
    await expect(heading.locator('[data-testid=pos-customer-chip]')).toContainText(name);
    await more();
    await capture(page, `${shot}-${label}`);
  });
}

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Llevar ${RUN}`, { name: `e2e Bravas ${RUN}`, sku: `E2E-AHEAD-${RUN}`, price: 750 });
  ({ openToday, later } = await openTodayForPickup(started.owner, `e2e Abierto ${RUN}`));
  await deliveryOrders(started.owner, true);
  const zone = { name: `e2e Centro ${RUN}`, postal_codes: [POSTAL_CODE], min_order: 0, delivery_fee: 250 };
  const made = await api<{ id: string }>(started.owner, A, 'POST', '/online_order/delivery_zones', zone);
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  deliveryZone = made.data.id;
});

test.afterAll(async () => {
  try {
    for (const checkId of checks) {
      expect((await api(started.owner, A, 'POST', '/sale/orders/void_ordered', { order_id: checkId })).status).toBe(200);
    }
    relayPass();
    await forgetThePickups(started.owner, PICKUP_NAME, openToday);
    await forgetThePickups(started.owner, DELIVERY_NAME, '');
    if (deliveryZone) await api(started.owner, A, 'POST', '/online_order/delivery_zones/delete', { id: deliveryZone });
    await deliveryOrders(started.owner, false);
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F10, F11: a pickup order accepted opens its takeaway check with the customer, and the phone sees it', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { page, phone, run } = started;
  await phone.setViewportSize(THREE_SIZES[2]);
  await phone.goto(`${A}/p/a/order`);
  await sendPickup(phone, await addDishAndOpenTheOrder(phone, run.productId), PICKUP_NAME, later);
  const sent = await sentAs(phone, 'pending');

  // Orders offers Accept on the pickup order too.
  const { orderId, row } = await waitingRow(page, PICKUP_NAME, PICKUP_NAME);
  await atEachSize(page, 'ONLINE-ORDER-PICKUP-ACCEPT');
  await rowAction(page, LIST, orderId, 'accept');
  await expect(toasts(page).last()).toContainText(`${PICKUP_NAME}’s pickup order is on its way to the kitchen.`);
  await expect(row).toHaveCount(0);
  const checkId = acceptedCheck(`${PICKUP_NAME} · ${later}`, PICKUP_NAME, orderId, 'takeaway');

  // The phone sees it accepted without touching anything.
  await expect(sent).toHaveAttribute('data-status', 'accepted', BY_ITSELF);
  await expect(sent).toContainText('It is on its way to the kitchen. You pay when you pick it up.');
  await atEachSize(phone, 'ONLINE-ORDER-PICKUP-ACCEPTED');

  await tillShows(page, checkId, PICKUP_NAME, 'ONLINE-ORDER-PICKUP-CHECK');
  await saveSessionForTheSweep(started.owner);
});

test('ONLINE_ORDER-F15: a delivery order accepted opens its check with the delivery line, and goes to the kitchen as delivery', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { page, phone, run } = started;
  const delivery = { name: DELIVERY_NAME, phone: '600 222 333', address: ADDRESS, postal_code: POSTAL_CODE, time: later };
  const sent = await sendDelivery(phone, { product_id: run.productId, quantity: 2 }, delivery);
  expect([sent.status, sent.total]).toEqual(['pending', 2 * 750 + 250]);

  // Orders shows it for delivery, with the customer, where it goes and its charge, and offers Accept.
  const { orderId, row } = await waitingRow(page, DELIVERY_NAME, `${DELIVERY_NAME} · +34600222333 · ${ADDRESS} · ${POSTAL_CODE}`);
  await expect(row).toContainText(/Delivery ·/);
  await expect(row).toContainText(/Delivery €2\.50/);
  await atEachSize(page, 'ONLINE-ORDER-DELIVERY-ACCEPT');
  await rowAction(page, LIST, orderId, 'accept');
  await expect(toasts(page).last()).toContainText(`${DELIVERY_NAME}’s delivery order is on its way to the kitchen.`);
  await expect(row).toHaveCount(0);

  // Its own check ends in the delivery line, its charge with where it goes and the phone in its note.
  const checkId = acceptedCheck(`${DELIVERY_NAME} · ${later}`, DELIVERY_NAME, orderId, 'delivery');
  const note = `${ADDRESS} · ${POSTAL_CODE} · +34600222333`;
  const charge = psql(`select id from sale_orderline where order_id = '${checkId}' and tax_category_key = 'restaurant.delivery'`);
  expect(psql(`select unit_price || ' ' || notes from sale_orderline where id = '${charge}'`)).toBe(`250 ${note}`);
  await tillShows(page, checkId, DELIVERY_NAME, 'ONLINE-ORDER-DELIVERY-CHECK', async () => {
    await expect(shown(page).locator(`[data-testid=pos-line-${charge}]`)).toContainText(note);
  });
  await saveSessionForTheSweep(started.owner);
});
