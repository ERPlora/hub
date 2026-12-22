// Accepting an order ahead end to end in a browser. A customer without a session orders from the business's order-ahead
// address on their phone: for pickup, through the page; for delivery, to a postal code of the run's own delivery zone,
// through the page's public door. The bell counts the pickup one and leads to Orders, where the staff accepts it
// without being asked, and a check of Sales of its own opens titled with the customer's name and the time, as an online
// order and with the customer on it; its round reaches the kitchen as what it is ordered for, and the till shows the
// check with its origin and its customer at each size.
// The pickup one's phone sees it accepted by itself; the delivery one's check ends in the delivery line, with where it
// goes and the phone in its note, and its kitchen ticket brings only the dish, never the charge, so it turns ready once
// the dish is done. The business is open all day today for the run (a special day of Schedules), undone
// after it; the run's checks are voided, and its orders, cards, dish, table zone and delivery zone removed.
// flow: ONLINE_ORDER-F10, ONLINE_ORDER-F11, ONLINE_ORDER-F15, KITCHEN-F05, KITCHEN-F11
import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectTheServersWords, featureNotice, noticeButton, serverCounter } from './action-center';
import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { addDishAndOpenTheOrder, type AheadRun, endAheadRun, sendDelivery, sendPickup, sentAs, startAheadRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { checkAtEachSize, stamp, tillReady } from './sale-helpers';
import { roomAboveRowLine, THREE_SIZES } from './screen';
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

let started: AheadRun;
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

/** The ticket of the check `checkId` brings only its dish `dishLine`: saved so, which is what its paper prints, and on
 *  the kitchen display at each size; tapping the dish takes the ticket off «Tickets» and onto «Ready». */
async function kitchenCooksOnly(page: Page, checkId: string, dishLine: string): Promise<void> {
  const ticketId = psql(`select id from kitchen_ticket where order_id = '${checkId}'`);
  expect(psql(`select string_agg(sale_line_id::text, ',') from kitchen_ticketitem where ticket_id = '${ticketId}'`)).toBe(dishLine);
  await page.goto(`${A}/kitchen/display`);
  const card = () => shown(page).locator(`[data-testid=kitchen-card-${ticketId}]`);
  await atEachSize(page, 'ONLINE-ORDER-DELIVERY-KITCHEN', async () => {
    await expect(card().locator('.ep-order-ticket__dish')).toHaveCount(1);
    await expect(card().locator(`[data-testid=kitchen-line-${dishLine}] .ep-order-ticket__qty`)).toHaveText('2×');
  });
  await card().locator(`[data-testid=kitchen-line-${dishLine}]`).click();
  await expect(card()).toHaveCount(0);
  await shown(page).locator('[data-testid=kitchen-display-view-ready]').click();
  await expect(card().locator(`[data-testid=kitchen-card-${ticketId}-status]`)).toHaveText('Ready');
  expect(psql(`select status from kitchen_ticket where id = '${ticketId}'`)).toBe('ready');
}

/** `page` captured as `name` at each of the three sizes, once still and once `more` holds. */
async function atEachSize(page: Page, name: string, more: (label: string) => Promise<void> = async () => {}): Promise<void> {
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await untilStill(page);
    await more(label);
    await capture(page, `${name}-${label}`);
  }
}

/** The check the owner's device has on screen at the till, which it comes back to on its own (SALE-F17). */
let onScreen: string | null = null;

/** At the till, the check `checkId` says it is an online order and whose it is, and whatever `more` looks for, at each
 *  size. A check of a test before still on the device, with lines and no table, is parked when the till asks. */
async function tillShows(page: Page, checkId: string, name: string, shot: string, more = async () => {}): Promise<void> {
  const before = onScreen;
  await page.goto(`${A}/sale/pos?order=${checkId}`);
  if (before && before !== checkId) await page.locator('[data-testid=pos-dirty-park]').click();
  onScreen = checkId;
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
  started = await startAheadRun(browser, RUN, 'Llevar', 750, POSTAL_CODE);
});

test.afterAll(async () => {
  try {
    for (const checkId of checks) {
      expect((await api(started.owner, A, 'POST', '/sale/orders/void_ordered', { order_id: checkId })).status).toBe(200);
    }
    relayPass();
  } finally {
    await endAheadRun(started, [PICKUP_NAME, DELIVERY_NAME]);
  }
});

test('ONLINE_ORDER-F10, F11: a pickup order accepted opens its takeaway check with the customer, and the phone sees it', async () => {
  const { page, phone, run, later } = started;
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  await phone.setViewportSize(THREE_SIZES[2]);
  await phone.goto(`${A}/p/a/order`);
  await sendPickup(phone, await addDishAndOpenTheOrder(phone, run.productId), PICKUP_NAME, later);
  const sent = await sentAs(phone, 'pending');

  // The bell counts it, in the server's words, and leads to Orders.
  await page.goto(`${A}/`);
  const counter = await serverCounter(started.owner, 'online_order.to_accept');
  expect([counter?.count, counter?.title]).toEqual([1, '1 order to accept']);
  expect(counter?.body).toBe('An order for pickup or delivery is waiting: accept it or reject it.');
  const featured = await featureNotice(page, '1 order to accept');
  await expectTheServersWords(featured, counter!);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    await expect(noticeButton(featured, 'See the orders')).toBeVisible();
    await capture(page, `ONLINE-ORDER-PICKUP-BELL-${size.width}x${size.height}`);
  }
  await noticeButton(featured, 'See the orders').click();
  await expect(page).toHaveURL(/\/online_order\/orders$/);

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
  // Its three lines leave room above the row's line, as a row of one line does.
  await atEachSize(phone, 'ONLINE-ORDER-PICKUP-ACCEPTED', async (label) => {
    expect(await roomAboveRowLine(sent), label).toBeGreaterThanOrEqual(8);
  });

  await tillShows(page, checkId, PICKUP_NAME, 'ONLINE-ORDER-PICKUP-CHECK');
  await saveSessionForTheSweep(started.owner);
});

test('ONLINE_ORDER-F15: a delivery order accepted opens its check with the delivery line, and goes to the kitchen as delivery', async () => {
  const { page, phone, run, later } = started;
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const delivery = { name: DELIVERY_NAME, phone: '600 222 333', address: ADDRESS, postal_code: POSTAL_CODE, time: later };
  const sent = await sendDelivery(phone, { product_id: run.productId, quantity: 2 }, delivery);
  expect([sent.status, sent.total]).toEqual(['pending', 2 * 750 + 250]);

  // Orders shows it for delivery, with the customer, where it goes and its charge, and offers Accept.
  const { orderId, row } = await waitingRow(page, DELIVERY_NAME, `${DELIVERY_NAME} · +34 600 222 333 · ${ADDRESS} · ${POSTAL_CODE}`);
  await expect(row).toContainText(/Delivery ·/);
  await expect(row).toContainText(/Delivery €2\.50/);
  await atEachSize(page, 'ONLINE-ORDER-DELIVERY-ACCEPT');
  await rowAction(page, LIST, orderId, 'accept');
  await expect(toasts(page).last()).toContainText(`${DELIVERY_NAME}’s delivery order is on its way to the kitchen.`);
  await expect(row).toHaveCount(0);

  // Its own check ends in the delivery line, its charge with where it goes and the phone in its note.
  const checkId = acceptedCheck(`${DELIVERY_NAME} · ${later}`, DELIVERY_NAME, orderId, 'delivery');
  const note = `${ADDRESS} · ${POSTAL_CODE} · +34 600 222 333`;
  const charge = psql(`select id from sale_orderline where order_id = '${checkId}' and tax_category_key = 'restaurant.delivery'`);
  expect(psql(`select unit_price || ' ' || notes from sale_orderline where id = '${charge}'`)).toBe(`250 ${note}`);
  await tillShows(page, checkId, DELIVERY_NAME, 'ONLINE-ORDER-DELIVERY-CHECK', async () => {
    await expect(shown(page).locator(`[data-testid=pos-line-${charge}]`)).toContainText(note);
  });

  // The kitchen cooks the dish and not the charge: done with the dish, the ticket is ready.
  const dishLine = psql(`select id from sale_orderline where order_id = '${checkId}' and id <> '${charge}'`);
  await kitchenCooksOnly(page, checkId, dishLine);
  await saveSessionForTheSweep(started.owner);
});
