// flow: ONLINE_ORDER-F05, TABLE-F28 — the first order a Reserved table sends from its QR, accepted in Orders, opens
// the table's check for the booking's party: Reservations shows the booking Seated with that check and the floor plan
// shows the table Occupied, each seen at the three sizes. What it makes is the reservation book's own
// (reservation-book-helpers.ts), deleted after the file, plus the run's dish and the orders and code of the table's QR.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { saveSessionForTheSweep } from './login';
import { forgetOnlineOrdersOf, newTableCode, sendFromTable } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { openTheBookAroundTheFile, planTile, shots, showDay, SOON, TAG, tile, zoneId } from './reservation-book-helpers';
import { bookingRow, confirmedBooking } from './reservation-party-helpers';
import { stamp } from './sale-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';

openTheBookAroundTheFile();

const LIST = 'online-order-orders';

test('ONLINE_ORDER-F05: the QR order of a Reserved table, once accepted, seats its booking with the check it opens', async ({ browser }) => {
  const turnedOn: string[] = [];
  const { context, page } = await ownerPage(browser, '/online_order/orders');
  await saveSessionForTheSweep(context);
  const visitor = await browser.newContext({ viewport: { width: 375, height: 667 } });
  const phone = await visitor.newPage();
  let tableId = '';
  let productId = '';
  try {
    await turnOnMissing(context, A, ['online_order'], turnedOn);
    productId = (await createProduct(context, { name: `${TAG} Cola`, sku: `E2E-RSV-QR-${stamp()}`, price: 250 })).id;
    tableId = (await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '57', capacity: 4 })).id;
    const ana = await confirmedBooking(context, `${TAG} Ana`, SOON, { table_id: tableId, party_size: 3 });

    const sent = await sendFromTable(phone, await newTableCode(context, tableId), { product_id: productId, quantity: 1 });
    await page.goto(`${A}/online_order/orders`);
    await rowAction(page, LIST, sent.id, 'accept');
    await expect(shown(page).locator(`[data-testid=${LIST}-row][data-id="${sent.id}"]`)).toHaveCount(0);

    relayPass();
    await page.goto(`${A}/reservation/reservations`);
    await showDay(page, ana.date);
    await expect(bookingRow(page, ana.id)).toContainText('Seated');
    const check = psql(`select id from table_tablesession where table_id = '${tableId}' and status = 'open'`);
    expect(psql(`select table_session_id from reservation_reservation where id = '${ana.id}'`)).toBe(check);
    await shots(page, 'ONLINE_ORDER-F05-seated-by-its-qr-order', async () => {
      await expect(bookingRow(page, ana.id)).toBeVisible();
    });

    await expect(await planTile(page, tableId)).toContainText('Occupied');
    await shots(page, 'ONLINE_ORDER-F05-occupied-on-the-plan', async () => {
      await expect(tile(page, tableId)).toBeVisible();
    });
  } finally {
    if (tableId) forgetOnlineOrdersOf(tableId);
    if (productId) await api(context, A, 'POST', '/inventory/products/delete', { id: productId });
    await turnOffTurnedOn(context, A, turnedOn);
    await visitor.close();
    await context.close();
  }
});
