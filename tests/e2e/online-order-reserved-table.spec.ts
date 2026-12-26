// flow: ONLINE_ORDER-F05, TABLE-F28 — the first order a Reserved table sends from its QR, accepted in Orders, opens
// the table's check for the booking's party: Reservations shows the booking Seated with that check and the floor plan
// shows the table Occupied, each seen at the three sizes. Accepted on its own, the check it opens is in the booking's
// customer's name, as the till shows it. What it makes is the reservation book's own (reservation-book-helpers.ts),
// deleted after the file, plus the run's dish and the orders and code of the table's QR.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { saveSessionForTheSweep } from './login';
import { forgetOnlineOrdersOf, newTableCode, sendFromTable } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { openTheBookAroundTheFile, planTile, shots, showDay, SOON, TAG, tile, zoneId } from './reservation-book-helpers';
import { bookingRow, confirmedBooking } from './reservation-party-helpers';
import { checkAtEachSize, stamp } from './sale-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';

openTheBookAroundTheFile();

const LIST = 'online-order-orders';
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
];

/** What each test drives: the owner's page, the phone at the table and the run's table of the terrace, with a dish. */
type Stage = { context: BrowserContext; page: Page; phone: Page; tableId: string; productId: string };

/** Online orders on, a dish and the table `number` of the run's zone, and the phone of a customer at the table; `play`
 *  runs with them, and whatever it made goes afterwards, Online orders turned off again if the test turned it on. */
async function atAReservedTable(browser: Browser, path: string, number: string, play: (stage: Stage) => Promise<void>) {
  const turnedOn: string[] = [];
  const { context, page } = await ownerPage(browser, path);
  const visitor = await browser.newContext({ viewport: { width: 375, height: 667 } });
  let tableId = '';
  let productId = '';
  try {
    await turnOnMissing(context, A, ['online_order'], turnedOn);
    productId = (await createProduct(context, { name: `${TAG} Cola ${number}`, sku: `E2E-RSV-QR-${number}-${stamp()}`, price: 250 })).id;
    tableId = (await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number, capacity: 4 })).id;
    await play({ context, page, phone: await visitor.newPage(), tableId, productId });
  } finally {
    if (tableId) forgetOnlineOrdersOf(tableId);
    if (productId) await api(context, A, 'POST', '/inventory/products/delete', { id: productId });
    await turnOffTurnedOn(context, A, turnedOn);
    await visitor.close();
    await context.close();
  }
}

test('ONLINE_ORDER-F05: the QR order of a Reserved table, once accepted, seats its booking with the check it opens', async ({ browser }) => {
  await atAReservedTable(browser, '/online_order/orders', '57', async ({ context, page, phone, tableId, productId }) => {
    await saveSessionForTheSweep(context);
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
  });
});

test('ONLINE_ORDER-F05: accepted on its own, the QR order of a Reserved table opens a check in the booking customer\'s name', async ({ browser }) => {
  await atAReservedTable(browser, '/table/floor-plan', '58', async ({ context, page, phone, tableId, productId }) => {
    await api(context, A, 'POST', '/online_order/settings', { auto_accept: true });
    try {
      const guest = `${TAG} Bea`;
      await confirmedBooking(context, guest, SOON, { table_id: tableId, party_size: 2 });

      const sent = await sendFromTable(phone, await newTableCode(context, tableId), { product_id: productId, quantity: 1 });
      expect(sent.status).toBe('accepted');
      const seated = await api<{ checks: { customer_name: string | null }[] }>(context, A, 'GET', `/table/tables/detail?id=${tableId}`);
      expect(seated.data.checks.map((check) => check.customer_name)).toEqual([guest]);

      const occupied = await planTile(page, tableId);
      await expect(occupied).toContainText('Occupied');
      await occupied.click();
      await checkAtEachSize(page, SIZES, async (label) => {
        await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toContainText(guest);
        await capture(page, `ONLINE_ORDER-F05-auto-accepted-check-customer-${label}`);
      });
    } finally {
      await api(context, A, 'POST', '/online_order/settings', { auto_accept: false });
    }
  });
});
