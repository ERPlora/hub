// A customer's personal data erased while their delivery order waits, end to end in a browser: their phone orders for
// delivery from the business's public door, the owner keeps Orders open, and the data is erased in Customers. When the
// worker's relay hands the erasure over, the row changes by itself to «Deleted customer», without an address, and keeps
// its time, what it orders and its delivery charge, in English and in Spanish and at each size. Accepting it opens no
// check and says why, and it is rejected, asked first about an order without a table. The business is open all day today for the run (a special day of Schedules),
// undone after it; the run's orders, card, dish, table zone and delivery zone are removed.
// flow: ONLINE_ORDER-F15, ONLINE_ORDER-F17
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { timeAsSaved } from './date-time-fields';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { type AheadRun, endAheadRun, sendDelivery, startAheadRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { stamp } from './sale-helpers';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const NAME = `e2e Luis ${RUN}`;
const ADDRESS = `Calle Mayor 3, 2.º B ${RUN}`;
const POSTAL_CODE = `Z${RUN.slice(-8)}`;
const LIST = 'online-order-orders';

let started: AheadRun;
let customerId = '';

const rowOf = (page: Page, orderId: string): Locator => shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);

test.beforeAll(async ({ browser }) => {
  started = await startAheadRun(browser, RUN, 'Borrado', 750, POSTAL_CODE);
});

test.afterAll(async () => {
  // The erased card gets the run's name back, so that it is forgotten with its order.
  if (customerId) psql(`update customer_customer set name = '${NAME}' where id = '${customerId}'`);
  await endAheadRun(started, [NAME]);
});

test('ONLINE_ORDER-F17: a delivery order of an erased customer loses its address by itself, and can only be rejected', async ({ browser }) => {
  const { owner, page, phone, run, later } = started;
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const delivery = { name: NAME, phone: '600 333 444', address: ADDRESS, postal_code: POSTAL_CODE, time: later };
  const sent = await sendDelivery(phone, { product_id: run.productId, quantity: 2 }, delivery);
  customerId = psql(`select customer_id from online_order_order where id = '${sent.id}'`);

  await page.goto(`${A}/online_order/orders`);
  const row = rowOf(page, sent.id);
  await expect(row).toContainText(`${NAME} · +34 600 333 444 · ${ADDRESS} · ${POSTAL_CODE}`);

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
    await rowAction(enEspanol, LIST, sent.id, 'reject');
    const asked = enEspanol.locator('.ep-confirm-dialog').last();
    await expect(asked).toContainText('¿Rechazar el encargo de un cliente borrado?');
    await expect(asked).toContainText('No se abre ninguna cuenta ni va nada a cocina. El cliente lo verá rechazado.');
    for (const size of THREE_SIZES) {
      await enEspanol.setViewportSize(size);
      const label = `${size.width}x${size.height}`;
      await capturedFitting(enEspanol, `ONLINE-ORDER-F15-reject-es-${label}`, label);
    }
    await asked.getByRole('button', { name: 'Cancelar' }).click();
  } finally {
    await spanish.close();
  }
  expect(psql(`select count(*) from sale_order where label like '% · ${timeAsSaved(later)}' and source = 'online' and status = 'open'`)).toBe('0');

  await rowAction(page, LIST, sent.id, 'reject');
  const confirm = page.locator('.ep-confirm-dialog').last();
  await expect(confirm).toContainText('Reject the delivery order of a deleted customer?');
  await expect(confirm).toContainText('No check is opened and nothing goes to the kitchen. The customer will see that it was rejected.');
  await confirm.getByRole('button', { name: 'Reject' }).click();
  await expect(toastSaying(page, 'The delivery order of a deleted customer was rejected.')).toBeVisible();
  await expect(row).toHaveCount(0);
  await saveSessionForTheSweep(owner);
});
