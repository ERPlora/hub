// flow: RESERVATION-F11, RESERVATION-F12, TABLE-F28 — a booking's party seated from the floor plan that has already
// left is marked Seated in the book without opening another check: its table stays free, and the booking completes.
// What it makes is the reservation book's own (reservation-book-helpers.ts), deleted after the file.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { bookByApi, openTheBookAroundTheFile, shots, showDay, SOON, TAG, tile, zoneId } from './reservation-book-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

openTheBookAroundTheFile();

test('Seating a booking whose party sat from the plan and left opens no other check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: '53', capacity: 4 });
    const guest = `${TAG} Eva`;
    const booked = await bookByApi(context, guest, SOON, { table_id: table.id });
    await post(context, '/reservation/reservations/confirm', { id: booked.id }, 200);

    await page.goto(`${A}/table/floor-plan`);
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
    await expect(tile(page, table.id)).toContainText('Reserved');
    await tile(page, table.id).click();
    await page.locator(`[data-testid=table-sheet-party-${booked.id}]`).click();
    await page.locator('[data-testid=table-guests-confirm]').click();
    await expect(tile(page, table.id)).toContainText('Occupied');
    const seated = await api<{ checks: { id: string }[] }>(context, A, 'GET', `/table/tables/detail?id=${table.id}`);
    const [check] = seated.data.checks;
    await post(context, '/table/sessions/close', { id: check!.id }, 200);
    await expect(tile(page, table.id)).toContainText('Available');

    await page.goto(`${A}/reservation/reservations`);
    await showDay(page, SOON.date);
    const row = shown(page).locator(`[data-testid=reservation-list-row][data-id="${booked.id}"]`);
    await expect(row).toContainText('Confirmed');
    await rowAction(page, 'reservation-list', booked.id, 'seat');
    await expect(toastSaying(page, `${guest} is seated.`)).toBeVisible();
    await expect(row).toContainText('Seated');
    await shots(page, 'RESERVATION-F11-already-left', async () => {
      await expect(row).toBeVisible();
    });
    expect(psql(`select count(*) from table_tablesession where table_id = '${table.id}'`)).toBe('1');

    await page.goto(`${A}/table/floor-plan`);
    await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
    await shots(page, 'RESERVATION-F11-table-stays-free', async () => {
      await expect(tile(page, table.id)).toContainText('Available');
    });

    await page.goto(`${A}/reservation/reservations`);
    await showDay(page, SOON.date);
    await page.setViewportSize({ width: 1280, height: 860 });
    await rowAction(page, 'reservation-list', booked.id, 'complete');
    await expect(row).toContainText('Completed');
  } finally {
    await context.close();
  }
});
