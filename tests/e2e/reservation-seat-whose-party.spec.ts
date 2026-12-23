// flow: TABLE-F28, RESERVATION-F11 — seating a Reserved table from the floor plan says whose party it is. Of two
// bookings painting the table, the one picked is Seated with the table's check and the other keeps waiting; a party
// with no reservation leaves the booking waiting, and when its own party comes «Seat» opens its own check. One party,
// one check. What it makes is the reservation book's own (reservation-book-helpers.ts), deleted after the file.
import { expect, type Page, test } from '@playwright/test';

import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { openTheBookAroundTheFile, shots, SOON, TAG, tile, zoneId } from './reservation-book-helpers';
import { bookingRow, confirmedBooking, ownPartyGetsItsOwnCheck, pickedIsSeated } from './reservation-party-helpers';
import { ownerPage, post } from './service-helpers';
import { A } from './stack';
import { startAfter } from './table-clock';

openTheBookAroundTheFile();

const party = (page: Page, id: string) => page.locator(`[data-testid=table-sheet-party-${id}]`);

async function onThePlan(page: Page, tableId: string): Promise<void> {
  await page.goto(`${A}/table/floor-plan`);
  await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
  await expect(tile(page, tableId)).toContainText('Reserved');
  await tile(page, tableId).click();
  await expect(page.locator('[data-testid=table-sheet-party-question]')).toBeVisible();
}

test('Of two bookings at a table, the one picked on the plan is seated with its check and the other waits', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  await saveSessionForTheSweep(context);
  try {
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '54', capacity: 4 });
    const ana = await confirmedBooking(context, `${TAG} Ana`, startAfter(new Date(), 30), { table_id: table.id, duration_minutes: 15 });
    const bea = await confirmedBooking(context, `${TAG} Bea`, startAfter(new Date(), 50), { table_id: table.id, party_size: 4 });

    await onThePlan(page, table.id);
    await expect(party(page, ana.id)).toContainText(`${TAG} Ana`);
    await expect(party(page, bea.id)).toContainText(`${TAG} Bea`);
    await expect(page.locator('[data-testid=table-sheet-party-walk-in]')).toHaveText('No reservation');
    await page.mouse.move(0, 0); // the tap on the table left the pointer over a button: no hover in the captures
    await shots(page, 'TABLE-F28-whose-party', async () => {
      await expect(party(page, bea.id)).toBeVisible();
    });
    await party(page, bea.id).click();
    await expect(page.locator('[data-testid=table-sheet-hold]')).toContainText(`${TAG} Bea`);
    await expect(page.locator('[data-testid=table-guests-value]')).toContainText('4');
    await page.locator('[data-testid=table-guests-confirm]').click();
    await expect(tile(page, table.id)).toContainText('Occupied');

    await pickedIsSeated(page, table.id, bea, ana, () =>
      shots(page, 'RESERVATION-F11-seated-from-the-plan', async () => {
        await expect(bookingRow(page, bea.id)).toBeVisible();
      }),
    );
  } finally {
    await context.close();
  }
});

test('A party with no reservation leaves the booking waiting, and its own party gets its own check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '55', capacity: 4 });
    const guest = `${TAG} Eva`;
    const eva = await confirmedBooking(context, guest, SOON, { table_id: table.id });

    await onThePlan(page, table.id);
    await page.locator('[data-testid=table-sheet-party-walk-in]').click();
    await expect(page.locator('[data-testid=table-sheet-hold]')).toHaveCount(0);
    await expect(page.locator('[data-testid=table-guests-value]')).toContainText('4');
    await page.locator('[data-testid=table-guests-quick-3]').click();
    await expect(tile(page, table.id)).toContainText('Occupied');
    const walkIn = psql(`select id from table_tablesession where table_id = '${table.id}'`);
    await post(context, '/table/sessions/close', { id: walkIn }, 200);
    await expect(tile(page, table.id)).toContainText('Reserved');

    await ownPartyGetsItsOwnCheck(page, table.id, eva.id, walkIn);

    await page.goto(`${A}/table/floor-plan`);
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
    await expect(tile(page, table.id)).toContainText('Occupied');
  } finally {
    await context.close();
  }
});
