// Ordering ahead for delivery end to end in a browser: a customer without a session opens the business's order-ahead
// address on their phone, which offers pickup or delivery, adds the run's dish, picks delivery and writes their name,
// phone, address, postal code and a delivery time today. With the postal code of the run's zone, the order adds its
// delivery charge to the total and holds back while the dishes do not reach the zone's minimum; a postal code of no zone
// is refused under its field and nothing is saved. With enough dishes the order is sent, waits in the staff's Orders,
// for delivery, with where it goes and its charge, and shows under «Your orders» as pending, with its delivery time and
// its total with the charge but neither who ordered it nor where it goes; reloading keeps it, and once the staff accepts
// it the phone sees it by itself. Turned off while a second customer orders, delivery goes from the order, which stays
// for pickup. The business is open all day today for the run (a special day of Schedules), with pickup and delivery on
// and a zone of its own, all undone after it; the run's check is voided, and its orders, cards and dish are removed.
// flow: ONLINE_ORDER-F14, ONLINE_ORDER-F16
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { timeAsSaved, timeAsShown } from './date-time-fields';
import {
  addDishAndOpenTheOrder,
  BY_ITSELF,
  deliverTo,
  deliveryOrders,
  endPhoneRun,
  fillDelivery,
  forgetThePickups,
  openTodayForPickup,
  type PhoneRun,
  sentAs,
  startPhoneRun,
  stopDelivering,
} from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { stamp } from './sale-helpers';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';

const RUN = stamp();
const NAME = `e2e Bea ${RUN}`;
const ADDRESS = 'Calle Mayor 3, 2.º B';
const POSTAL_CODE = `Z${RUN.slice(-8)}`;
const NOWHERE = `Y${RUN.slice(-8)}`;
const LIST = 'online-order-orders';
const ORDERS = `select id from online_order_order where customer_id in (select id from customer_customer where name = '${NAME}')`;

let started: PhoneRun;
let openToday = '';
/** Half an hour from now on the business's clock, on the picker's five minutes; empty past the day's end. */
let later = '';
let deliveryZone = '';

/** Low and narrow phones, and the low one with its keyboard up. */
const LOW_PHONES = [
  { width: 375, height: 667 },
  { width: 320, height: 568 },
  { width: 375, height: 400 },
  { width: 320, height: 400 },
] as const;

/** Whether all of `part` is on the screen with nothing over it: what is painted at its top and at its bottom is its own. */
const readWhole = (part: Locator): Promise<boolean> =>
  part.evaluate((el) => {
    const { left, top, width, bottom } = el.getBoundingClientRect();
    return [top + 2, bottom - 2].every((y) => el.contains(document.elementFromPoint(left + width / 2, y)));
  });

const send = (phone: Page) => phone.locator('[data-testid=oo-order-sheet-submit]').last();

type Watched = { said: string[]; watcher: MutationObserver };

/** From now on, whatever of `words` the order's sheet paints until `said()` is asked: what the customer would read on
 *  the sheet while it leaves, however briefly. */
async function watchTheSheet(phone: Page, words: string[]): Promise<{ said: () => Promise<string[]> }> {
  await phone.evaluate((watched) => {
    const said: string[] = [];
    const look = () => {
      for (const sheet of document.querySelectorAll('[data-testid=oo-order-sheet]')) {
        for (const word of watched) if (sheet.textContent?.includes(word) && !said.includes(word)) said.push(word);
      }
    };
    const watcher = new MutationObserver(look);
    watcher.observe(document.body, { subtree: true, childList: true, characterData: true });
    (window as unknown as { sheetWatched: Watched }).sheetWatched = { said, watcher };
  }, words);
  return {
    said: () =>
      phone.evaluate(() => {
        const { said, watcher } = (window as unknown as { sheetWatched: Watched }).sheetWatched;
        watcher.disconnect();
        return said;
      }),
  };
}

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Domicilio ${RUN}`, { name: `e2e Bravas ${RUN}`, sku: `E2E-DELIVERY-${RUN}`, price: 550 });
  ({ openToday, later } = await openTodayForPickup(started.owner, `e2e Abierto ${RUN}`));
  const zone = { name: `e2e Centro ${RUN}`, postal_codes: [POSTAL_CODE], min_order: 1500, delivery_fee: 250 };
  deliveryZone = await deliverTo(started.owner, zone);
});

test.afterAll(async () => {
  try {
    for (const id of psql(`select id from sale_order where label = '${NAME} · ${timeAsSaved(later)}' and status = 'open'`).split('\n').filter(Boolean)) {
      expect((await api(started.owner, A, 'POST', '/sale/orders/void_ordered', { order_id: id })).status).toBe(200);
    }
    relayPass();
    await forgetThePickups(started.owner, NAME, openToday);
    await stopDelivering(started.owner, deliveryZone);
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F14, F16: a customer orders for delivery with their zone’s charge and minimum, it waits in Orders and their phone sees it accepted', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { page, phone, run } = started;
  await phone.goto(`${A}/p/a/order`);
  await expect(shown(phone).locator('[data-testid=oo-menu-table]')).toHaveText('Pickup or delivery');
  await capturedAtEachSize(phone, 'ONLINE-ORDER-DELIVERY', `oo-menu-dish-${run.productId}`);
  await phone.setViewportSize(THREE_SIZES[0]);

  // One dish to the zone's postal code, typed in small letters: the charge shows and the minimum holds it back.
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  await fillDelivery(phone, sheet, { name: NAME, address: ADDRESS, postalCode: POSTAL_CODE.toLowerCase(), time: later });
  await expect(sheet.locator('[data-testid=oo-order-delivery]')).toHaveText('Delivery · €2.50');
  await expect(sheet.locator('[data-testid=oo-order-total]')).toContainText('€8.00');
  const minimum = sheet.getByText('The minimum delivery order in your area is €15.00: add something else.');
  await expect(minimum).toBeVisible();
  await expect(send(phone)).toHaveJSProperty('disabled', true);
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await phone.setViewportSize(size);
    await expect(minimum).toBeVisible();
    await capturedFitting(phone, `ONLINE-ORDER-DELIVERY-ORDER-${label}`, label);
  }
  // Why it waits is read with «Send order» wherever the customer is on the sheet: on a low phone, on a narrow one and
  // with the keyboard up, which takes the page's height (`interactive-widget=resizes-content`).
  for (const size of LOW_PHONES) {
    await phone.setViewportSize(size);
    for (const field of ['oo-order-total', 'oo-delivery-postal-code', 'oo-pickup-time']) {
      await sheet.locator(`[data-testid=${field}]`).scrollIntoViewIfNeeded();
      await expect.poll(() => readWhole(minimum), `the minimum at ${size.width}x${size.height} on ${field}`).toBe(true);
      await expect(send(phone)).toBeInViewport({ ratio: 1 }); // off, it takes no pointer: `readWhole` would look through it
    }
    await capture(phone, `ONLINE-ORDER-DELIVERY-MINIMUM-${size.width}x${size.height}`);
  }
  await phone.setViewportSize(THREE_SIZES[0]);

  // A postal code no zone delivers to is refused under its field, and nothing is saved.
  await sheet.locator('[data-testid=oo-delivery-postal-code] input').fill(NOWHERE);
  await expect(sheet.locator('[data-testid=oo-order-delivery]')).toHaveCount(0);
  await send(phone).click();
  await expect(sheet.locator('[data-testid=oo-delivery-postal-code]')).toContainText('We do not deliver to that postal code.');
  expect(psql(`select count(*) from (${ORDERS}) sent`)).toBe('0');

  // Corrected, the reason goes at once; closing the sheet to add something and opening it again keeps it gone (hub#3322).
  const refused = 'We do not deliver to that postal code.';
  await sheet.locator('[data-testid=oo-delivery-postal-code] input').fill(POSTAL_CODE);
  await expect(sheet.locator('[data-testid=oo-delivery-postal-code]')).not.toContainText(refused);
  await sheet.locator('[data-testid=oo-order-sheet-close]').click();
  await expect(sheet).toBeHidden();
  await phone.locator('[data-testid=oo-order-view]').click();
  await expect(sheet.locator('[data-testid=oo-order-delivery]')).toBeVisible();
  await expect(sheet.locator('[data-testid=oo-delivery-postal-code]')).not.toContainText(refused);
  await capturedFitting(phone, 'ONLINE-ORDER-DELIVERY-REOPENED-390', '390');

  // Three dishes reach the minimum: the order goes, with the charge in its total.
  await sheet.locator('[data-testid$=-plus][data-testid^=oo-order-qty-]').click();
  await sheet.locator('[data-testid$=-plus][data-testid^=oo-order-qty-]').click();
  await expect(minimum).toHaveCount(0);
  await expect(sheet.locator('[data-testid=oo-order-total]')).toContainText('€19.00');
  // As it leaves, the sheet still shows the order sent: never that it is empty nor short of the minimum (hub#4951).
  const leaving = await watchTheSheet(phone, ['Your order is empty', 'The minimum delivery order in your area']);
  await send(phone).click();
  await expect(sheet).toBeHidden();
  expect(await leaving.said()).toEqual([]);
  const sent = `select channel || ' ' || address || ' ' || postal_code || ' ' || delivery_fee || ' ' || total || ' ' || status from online_order_order where id in (${ORDERS})`;
  expect(psql(sent)).toBe(`delivery ${ADDRESS} ${POSTAL_CODE} 250 1900 pending`);

  // «Your orders» shows it as it was sent, and without who ordered it or where it goes; reloading keeps it.
  const orderId = psql(ORDERS);
  await sentAs(phone, 'pending');
  await phone.reload();
  const mine = await sentAs(phone, 'pending');
  await expect(mine).toContainText(`Delivery · ${timeAsShown(later)}`);
  await expect(mine).toContainText('€19.00');
  await expect(mine).toContainText('The restaurant will confirm it shortly.');
  for (const personal of [NAME, ADDRESS, POSTAL_CODE]) await expect(shown(phone)).not.toContainText(personal);
  await capturedAtEachSize(phone, 'ONLINE-ORDER-DELIVERY-SENT', `oo-sent-order-${orderId}`);

  await page.goto(`${A}/online_order/orders`);
  const row = shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);
  await expect(row).toContainText(`${NAME} · +34 600 222 333 · ${ADDRESS} · ${POSTAL_CODE}`);

  // Accepted, the phone sees it without touching anything.
  await rowAction(page, LIST, orderId, 'accept');
  await expect(row).toHaveCount(0);
  await expect(mine).toHaveAttribute('data-status', 'accepted', BY_ITSELF);
  await expect(mine).toContainText('It is on its way to the kitchen. You pay when you receive it.');
  await expect(mine).toContainText(`Delivery · ${timeAsShown(later)}`);
  await capturedAtEachSize(phone, 'ONLINE-ORDER-DELIVERY-ACCEPTED', `oo-sent-order-${orderId}`);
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
  await fillDelivery(phone, sheet, { name: NAME, address: ADDRESS, postalCode: POSTAL_CODE, time: later });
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
