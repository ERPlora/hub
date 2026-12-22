// flow: SALE-F19, TABLE-F12, TABLE-F28, RESERVATION-F11 — seating a Reserved table from «Choose table» in the till says
// whose party it is, as the floor plan does. Of two bookings painting the table, the one picked is Seated with the
// table's check and the other keeps waiting; a party with no reservation leaves the booking waiting, and when its own
// party comes «Seat» opens its own check. One party, one check. What it makes is the reservation book's own
// (reservation-book-helpers.ts), deleted after the file.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { saveSessionForTheSweep } from './login';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { bookByApi, openTheBookAroundTheFile, shots, showDay, SOON, TAG, zoneId } from './reservation-book-helpers';
import { tillReady } from './sale-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';
import { startAfter, type WallTime } from './table-clock';
import { toastSaying } from './toast-helpers';

openTheBookAroundTheFile();

const question = (page: Page) => page.locator('ion-modal[data-testid=pos-table-party]');
const party = (page: Page, id: string) => question(page).locator(`[data-testid=pos-table-party-${id}]`);
const row = (page: Page, id: string) => shown(page).locator(`[data-testid=reservation-list-row][data-id="${id}"]`);

async function confirmed(context: BrowserContext, guest: string, when: WallTime, more: Record<string, unknown>) {
  const booked = await bookByApi(context, guest, when, more);
  await post(context, '/reservation/reservations/confirm', { id: booked.id }, 200);
  return booked;
}

/** «Choose table» on an empty till, the run's table found by its number and tapped: the question opens. */
async function tapInTheTill(page: Page, tableId: string, number: string): Promise<void> {
  await page.goto(`${A}/sale/pos`);
  await tillReady(page);
  await shown(page).locator('[data-testid=pos-table-trigger]').click();
  const picker = page.locator('ion-modal[data-testid=pos-table]');
  await picker.locator('ion-searchbar input').fill(number);
  const tile = picker.locator(`[data-testid=pos-table-tile-${tableId}]`);
  await expect(tile).toContainText('Reserved');
  await tile.click();
  await expect(question(page).locator('[data-testid=pos-table-party-question]')).toHaveText('Whose party is it?');
}

const sessionsAt = (tableId: string, where = 'true') =>
  psql(`select count(*) from table_tablesession where table_id = '${tableId}' and ${where}`);

test('Of two bookings at a table, the one picked in the till is seated with its check and the other waits', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  await saveSessionForTheSweep(context);
  try {
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '64', capacity: 4 });
    const ana = await confirmed(context, `${TAG} Ana`, startAfter(new Date(), 30), { table_id: table.id, duration_minutes: 15 });
    const bea = await confirmed(context, `${TAG} Bea`, startAfter(new Date(), 50), { table_id: table.id, party_size: 4 });

    await tapInTheTill(page, table.id, '64');
    await expect(question(page).locator('[data-testid=pos-table-party-title]')).toContainText('Table 64');
    await expect(party(page, ana.id)).toContainText(`${TAG} Ana`);
    await expect(party(page, bea.id)).toContainText(`${TAG} Bea`);
    await expect(party(page, bea.id)).toContainText('4 pax');
    await expect(party(page, 'walk-in')).toHaveText('No reservation');
    expect(sessionsAt(table.id)).toBe('0');
    await page.mouse.move(0, 0); // the tap on the table left the pointer over a button: no hover in the captures
    await shots(page, 'SALE-F19-whose-party', async () => {
      await expect(party(page, bea.id)).toBeVisible();
    });
    await party(page, bea.id).click();
    await expect(question(page)).toBeHidden();
    await expect(page.locator('ion-modal[data-testid=pos-table]')).toBeHidden();
    await expect(shown(page).locator('[data-testid=pos-table-chip]')).toHaveText('Table 64');

    relayPass();
    await page.goto(`${A}/reservation/reservations`);
    await showDay(page, SOON.date);
    await expect(row(page, bea.id)).toContainText('Seated');
    await expect(row(page, ana.id)).toContainText('Confirmed');
    const check = psql(`select id from table_tablesession where table_id = '${table.id}'`);
    expect(psql(`select table_session_id from reservation_reservation where id = '${bea.id}'`)).toBe(check);
    expect(psql(`select guests_count from table_tablesession where id = '${check}'`)).toBe('4');
    expect(sessionsAt(table.id)).toBe('1');
  } finally {
    await context.close();
  }
});

test('A party with no reservation seated in the till leaves the booking waiting, and its own party gets its own check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  try {
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '65', capacity: 4 });
    const eva = await confirmed(context, `${TAG} Eva`, SOON, { table_id: table.id });

    await tapInTheTill(page, table.id, '65');
    await party(page, 'walk-in').click();
    await expect(question(page)).toBeHidden();
    await expect(shown(page).locator('[data-testid=pos-table-chip]')).toHaveText('Table 65');
    const walkIn = psql(`select id from table_tablesession where table_id = '${table.id}'`);
    await post(context, '/table/sessions/close', { id: walkIn }, 200);

    relayPass();
    await page.goto(`${A}/reservation/reservations`);
    await showDay(page, SOON.date);
    await expect(row(page, eva.id)).toContainText('Confirmed');
    await rowAction(page, 'reservation-list', eva.id, 'seat');
    await expect(toastSaying(page, 'its check is open in Sales')).toBeVisible();
    await expect(row(page, eva.id)).toContainText('Seated');
    expect(sessionsAt(table.id)).toBe('2');
    expect(sessionsAt(table.id, "status = 'open'")).toBe('1');
    expect(psql(`select table_session_id = '${walkIn}' from reservation_reservation where id = '${eva.id}'`)).toBe('f');
  } finally {
    await context.close();
  }
});
