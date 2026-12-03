// A customer's personal data erased while their delivery order waits, end to end in a browser: their phone orders for
// delivery from the business's public door, the owner keeps Orders open, and the data is erased in Customers. When the
// worker's relay hands the erasure over, the row changes by itself to «Deleted customer», without an address, and keeps
// its time, what it orders and its delivery charge, in English and in Spanish and at each size. Accepting it opens no
// check and says why, and it is rejected. The business is open all day today for the run (a special day of Schedules),
// undone after it; the run's orders, card, dish, table zone and delivery zone are removed.
// flow: ONLINE_ORDER-F17
import { expect, type Locator, type Page, test } from '@playwright/test';

import { A, api, capture, psql, saveSessionForTheSweep, shown, signedInSpanish } from './helpers';
import {
  deliverTo,
  endPhoneRun,
  forgetThePickups,
  openTodayForPickup,
  type PhoneRun,
  sendDelivery,
  startPhoneRun,
  stopDelivering,
} from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { rowAction } from './service-helpers';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const NAME = `e2e Luis ${RUN}`;
const ADDRESS = `Calle Mayor 3, 2.º B ${RUN}`;
const POSTAL_CODE = `Z${RUN.slice(-8)}`;
const LIST = 'online-order-orders';

let started: PhoneRun;
let openToday = '';
/** Half an hour from now on the business's clock, on the picker's five minutes; empty past the day's end. */
let later = '';
let deliveryZone = '';
let customerId = '';

const rowOf = (page: Page, orderId: string): Locator => shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Borrado ${RUN}`, { name: `e2e Bravas ${RUN}`, sku: `E2E-ERASED-${RUN}`, price: 750 });
  ({ openToday, later } = await openTodayForPickup(started.owner, `e2e Abierto ${RUN}`));
  const zone = { name: `e2e Centro ${RUN}`, postal_codes: [POSTAL_CODE], min_order: 0, delivery_fee: 250 };
  deliveryZone = await deliverTo(started.owner, zone);
});

test.afterAll(async () => {
  try {
    // The erased card gets the run's name back, so that it is forgotten with its order.
    if (customerId) psql(`update customer_customer set name = '${NAME}' where id = '${customerId}'`);
    await forgetThePickups(started.owner, NAME, openToday);
    await stopDelivering(started.owner, deliveryZone);
  } finally {
    await endPhoneRun(started);
  }
});

test('ONLINE_ORDER-F17: a delivery order of an erased customer loses its address by itself, and can only be rejected', async ({ browser }) => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { owner, page, phone, run } = started;
  const delivery = { name: NAME, phone: '600 333 444', address: ADDRESS, postal_code: POSTAL_CODE, time: later };
  const sent = await sendDelivery(phone, { product_id: run.productId, quantity: 2 }, delivery);
  customerId = psql(`select customer_id from online_order_order where id = '${sent.id}'`);

  await page.goto(`${A}/online_order/orders`);
  const row = rowOf(page, sent.id);
  await expect(row).toContainText(`${NAME} · +34600333444 · ${ADDRESS} · ${POSTAL_CODE}`);

  const erased = await api(owner, A, 'POST', '/customer/customers/erase', { id: customerId });
  expect(erased.status, JSON.stringify(erased.data)).toBe(200);
  relayPass();
  await expect(row).toContainText('Deleted customer');
  await expect(row).not.toContainText(ADDRESS);
  await expect(row).not.toContainText(POSTAL_CODE);
  await expect(row).not.toContainText(NAME);
  await expect(row).toContainText(/Delivery ·/);
  await expect(row).toContainText(/Delivery €2\.50/);
  const kept = `select '[' || address || postal_code || '] ' || status || ' ' || total from online_order_order where id = '${sent.id}'`;
  expect(psql(kept)).toBe('[] pending 1750');
  await capturedAtEachSize(page, 'ONLINE-ORDER-F17-en', `${LIST}-row`);

  const { context: spanish, page: enEspanol } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/online_order/orders');
  try {
    await expect(rowOf(enEspanol, sent.id)).toContainText('Cliente borrado');
    await expect(rowOf(enEspanol, sent.id)).not.toContainText(ADDRESS);
    await capturedAtEachSize(enEspanol, 'ONLINE-ORDER-F17-es', `${LIST}-row`);
    await rowAction(enEspanol, LIST, sent.id, 'accept');
    await expect(toastSaying(enEspanol, 'Este encargo ya no tiene dirección de entrega: recházalo.')).toBeVisible();
    await capture(enEspanol, 'ONLINE-ORDER-F17-refused');
  } finally {
    await spanish.close();
  }
  expect(psql(`select count(*) from sale_order where label like '%${later}' and source = 'online' and status = 'open'`)).toBe('0');

  await rowAction(page, LIST, sent.id, 'reject');
  const confirm = page.locator('.ep-confirm-dialog').last();
  await expect(confirm).toContainText('Reject the delivery order of a deleted customer?');
  await confirm.getByRole('button', { name: 'Reject' }).click();
  await expect(toastSaying(page, 'The delivery order of a deleted customer was rejected.')).toBeVisible();
  await expect(row).toHaveCount(0);
  await saveSessionForTheSweep(owner);
});
