// flow: SALE-F19, TABLE-F12, TABLE-F28, RESERVATION-F11 — seating a Reserved table from «Choose table» in the till says
// whose party it is, as the floor plan does. Of two bookings painting the table, the one picked is Seated with the
// table's check and the other keeps waiting; a party with no reservation leaves the booking waiting, and when its own
// party comes «Seat» opens its own check. One party, one check. What it makes is the reservation book's own
// (reservation-book-helpers.ts), deleted after the file.
import { expect, type Page, test } from '@playwright/test';

import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { openTheBookAroundTheFile, shots, SOON, TAG, zoneId } from './reservation-book-helpers';
import { confirmedBooking, ownPartyGetsItsOwnCheck, pickedIsSeated, sessionsAt } from './reservation-party-helpers';
import { tillReady } from './sale-helpers';
import { ownerPage, post } from './service-helpers';
import { A } from './stack';
import { startAfter } from './table-clock';

openTheBookAroundTheFile();

const question = (page: Page) => page.locator('ion-modal[data-testid=pos-table-party]');
const party = (page: Page, id: string) => question(page).locator(`[data-testid=pos-table-party-${id}]`);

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

test('Of two bookings at a table, the one picked in the till is seated with its check and the other waits', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  await saveSessionForTheSweep(context);
  try {
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '64', capacity: 4 });
    const at = { table_id: table.id };
    const ana = await confirmedBooking(context, `${TAG} Ana`, startAfter(new Date(), 30), { ...at, duration_minutes: 15 });
    const bea = await confirmedBooking(context, `${TAG} Bea`, startAfter(new Date(), 50), { ...at, party_size: 4 });

    await tapInTheTill(page, table.id, '64');
    await expect(question(page).locator('[data-testid=pos-table-party-title]')).toContainText('Table 64');
    await expect(party(page, ana.id)).toContainText(`${TAG} Ana`);
    await expect(party(page, bea.id)).toContainText(`${TAG} Bea`);
    await expect(party(page, bea.id)).toContainText('4 pax');
    await expect(party(page, 'walk-in')).toHaveText('No reservation');
    // Stacked on «Choose table», the question dims it as deep as the picker dims the till: a till's sheet keeps its own
    // backdrop over another window too.
    await expect(question(page)).toHaveCSS('--backdrop-opacity', '0.6');
    expect(sessionsAt(table.id)).toBe('0');
    await page.mouse.move(0, 0); // the tap on the table left the pointer over a button: no hover in the captures
    await shots(page, 'SALE-F19-whose-party', async () => {
      await expect(party(page, bea.id)).toBeVisible();
    });
    await party(page, bea.id).click();
    await expect(question(page)).toBeHidden();
    await expect(page.locator('ion-modal[data-testid=pos-table]')).toBeHidden();
    await expect(shown(page).locator('[data-testid=pos-table-chip]')).toHaveText('Table 64');

    const check = await pickedIsSeated(page, table.id, bea, ana);
    expect(psql(`select guests_count from table_tablesession where id = '${check}'`)).toBe('4');
  } finally {
    await context.close();
  }
});

test('A party with no reservation seated in the till leaves the booking waiting, and its own party gets its own check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  try {
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '65', capacity: 4 });
    const eva = await confirmedBooking(context, `${TAG} Eva`, SOON, { table_id: table.id });

    await tapInTheTill(page, table.id, '65');
    await party(page, 'walk-in').click();
    await expect(question(page)).toBeHidden();
    await expect(shown(page).locator('[data-testid=pos-table-chip]')).toHaveText('Table 65');
    const walkIn = psql(`select id from table_tablesession where table_id = '${table.id}'`);
    await post(context, '/table/sessions/close', { id: walkIn }, 200);

    await ownPartyGetsItsOwnCheck(page, table.id, eva.id, walkIn);
  } finally {
    await context.close();
  }
});
