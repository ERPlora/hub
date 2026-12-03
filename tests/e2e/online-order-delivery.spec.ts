// Ordering ahead for delivery end to end in a browser: a customer without a session opens the business's order-ahead
// address on their phone, which offers pickup or delivery, adds the run's dish, picks delivery and writes their name,
// phone, address, postal code and a delivery time today. With the postal code of the run's zone, the order adds its
// delivery charge to the total and holds back while the dishes do not reach the zone's minimum; a postal code of no zone
// is refused under its field and nothing is saved. With enough dishes the order is sent and waits in the staff's Orders,
// for delivery, with where it goes and its charge. Turned off while a second customer orders, delivery goes from the
// order, which stays for pickup. The business is open all day today for the run (a special day of Schedules), with
// pickup and delivery on and a zone of its own, all undone after it; the run's orders, cards and dish are removed.
// flow: ONLINE_ORDER-F14
import { expect, type Locator, type Page, test } from '@playwright/test';

import { pickTime } from './date-time-fields';
import { A, api, psql, saveSessionForTheSweep, shown } from './helpers';
import {
  addDishAndOpenTheOrder,
  deliveryOrders,
  endPhoneRun,
  forgetThePickups,
  openTodayForPickup,
  type PhoneRun,
  startPhoneRun,
} from './online-order-helpers';
import { stamp } from './sale-helpers';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';

const RUN = stamp();
const NAME = `e2e Bea ${RUN}`;
const ADDRESS = 'Calle Mayor 3, 2.º B';
const POSTAL_CODE = `Z${RUN.slice(-8)}`;
const NOWHERE = `Y${RUN.slice(-8)}`;
const ORDERS = `select id from online_order_order where customer_id in (select id from customer_customer where name = '${NAME}')`;

let started: PhoneRun;
let openToday = '';
/** Half an hour from now on the business's clock, on the picker's five minutes; empty past the day's end. */
let later = '';
let deliveryZone = '';

/** On the order's sheet, delivery picked and filled in for `NAME` to `postalCode` at `time`. */
async function fillDelivery(phone: Page, sheet: Locator, postalCode: string, time: string): Promise<void> {
  await sheet.locator('[data-testid=oo-ahead-way-delivery]').click();
  await sheet.locator('[data-testid=oo-pickup-name] input').fill(NAME);
  await sheet.locator('[data-testid=oo-pickup-phone] input').fill('600 222 333');
  await sheet.locator('[data-testid=oo-delivery-address] input').fill(ADDRESS);
  await sheet.locator('[data-testid=oo-delivery-postal-code] input').fill(postalCode);
  if (time) await pickTime(phone, sheet.locator('[data-testid=oo-pickup-time]'), time);
}

const send = (phone: Page) => phone.locator('[data-testid=oo-order-sheet-submit]').last();

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Domicilio ${RUN}`, { name: `e2e Bravas ${RUN}`, sku: `E2E-DELIVERY-${RUN}`, price: 550 });
  ({ openToday, later } = await openTodayForPickup(started.owner, `e2e Abierto ${RUN}`));
  await deliveryOrders(started.owner, true);
  const zone = { name: `e2e Centro ${RUN}`, postal_codes: [POSTAL_CODE], min_order: 1500, delivery_fee: 250 };
  const made = await api<{ id: string }>(started.owner, A, 'POST', '/online_order/delivery_zones', zone);
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  deliveryZone = made.data.id;
});

test.afterAll(async () => {
  try {
    await forgetThePickups(started.owner, NAME, openToday);
    if (deliveryZone) await api(started.owner, A, 'POST', '/online_order/delivery_zones/delete', { id: deliveryZone });
    await deliveryOrders(started.owner, false);
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F14: a customer orders for delivery with their zone’s charge and minimum, and it waits in Orders', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { page, phone, run } = started;
  await phone.goto(`${A}/p/a/order`);
  await expect(shown(phone).locator('[data-testid=oo-menu-table]')).toHaveText('Pickup or delivery');
  await capturedAtEachSize(phone, 'ONLINE-ORDER-DELIVERY', `oo-menu-dish-${run.productId}`);
  await phone.setViewportSize(THREE_SIZES[0]);

  // One dish to the zone's postal code, typed in small letters: the charge shows and the minimum holds it back.
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  await fillDelivery(phone, sheet, POSTAL_CODE.toLowerCase(), later);
  await expect(sheet.locator('[data-testid=oo-order-delivery]')).toHaveText('Delivery · €2.50');
  await expect(sheet.locator('[data-testid=oo-order-total]')).toContainText('€8.00');
  await expect(sheet.locator('[data-testid=oo-order-minimum]')).toContainText(
    'The minimum delivery order in your area is €15.00: add something else.',
  );
  await expect(send(phone)).toHaveJSProperty('disabled', true);
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await phone.setViewportSize(size);
    await expect(sheet.locator('[data-testid=oo-order-minimum]')).toBeVisible();
    await capturedFitting(phone, `ONLINE-ORDER-DELIVERY-ORDER-${label}`, label);
  }
  await phone.setViewportSize(THREE_SIZES[0]);

  // A postal code no zone delivers to is refused under its field, and nothing is saved.
  await sheet.locator('[data-testid=oo-delivery-postal-code] input').fill(NOWHERE);
  await expect(sheet.locator('[data-testid=oo-order-delivery]')).toHaveCount(0);
  await send(phone).click();
  await expect(sheet.locator('[data-testid=oo-delivery-postal-code]')).toContainText('We do not deliver to that postal code.');
  expect(psql(`select count(*) from (${ORDERS}) sent`)).toBe('0');

  // Three dishes reach the minimum: the order goes, with the charge in its total.
  await sheet.locator('[data-testid=oo-delivery-postal-code] input').fill(POSTAL_CODE);
  await sheet.locator('[data-testid$=-plus][data-testid^=oo-order-qty-]').click();
  await sheet.locator('[data-testid$=-plus][data-testid^=oo-order-qty-]').click();
  await expect(sheet.locator('[data-testid=oo-order-minimum]')).toHaveCount(0);
  await expect(sheet.locator('[data-testid=oo-order-total]')).toContainText('€19.00');
  await send(phone).click();
  await expect(sheet).toBeHidden();
  const sent = `select channel || ' ' || address || ' ' || postal_code || ' ' || delivery_fee || ' ' || total || ' ' || status from online_order_order where id in (${ORDERS})`;
  expect(psql(sent)).toBe(`delivery ${ADDRESS} ${POSTAL_CODE} 250 1900 pending`);

  await page.goto(`${A}/online_order/orders`);
  const row = shown(page).locator(`[data-testid=online-order-orders-row][data-id="${psql(ORDERS)}"]`);
  await expect(row).toContainText(`${NAME} · +34600222333 · ${ADDRESS} · ${POSTAL_CODE}`);
  await saveSessionForTheSweep(started.owner);
});

test('ONLINE_ORDER-F14: delivery turned off while ordering goes from the order, which stays to be sent for pickup', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { phone, run } = started;
  const before = psql(`select count(*) from (${ORDERS}) sent`);
  await phone.goto(`${A}/p/a/order`);
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  await sheet.locator('[data-testid$=-plus][data-testid^=oo-order-qty-]').click();
  await sheet.locator('[data-testid$=-plus][data-testid^=oo-order-qty-]').click();
  await fillDelivery(phone, sheet, POSTAL_CODE, later);
  await deliveryOrders(started.owner, false);
  await send(phone).click();
  await expect(sheet.locator('[data-testid=oo-order-sheet-error]')).toContainText(
    'This business is not taking delivery orders right now.',
  );
  await expect(sheet.locator('[data-testid=oo-ahead-way-delivery]')).toHaveCount(0);
  await expect(sheet.locator('[data-testid=oo-delivery-address]')).toHaveCount(0);
  await expect(sheet.locator('[data-testid^=oo-order-line-]')).toHaveCount(1);
  await expect(shown(phone).locator('[data-testid=oo-menu-table]')).toHaveText('Pickup');
  expect(psql(`select count(*) from (${ORDERS}) sent`)).toBe(before);
});
