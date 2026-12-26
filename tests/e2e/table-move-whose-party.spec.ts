// flow: TABLE-F15, TABLE-F24, TABLE-F28, RESERVATION-F11 — taking a check to a Reserved table asks whose party it is, as
// seating there does: transferring it on the floor plan and seating a parked one again. The booking picked is Seated
// with that check and the other keeps waiting. What it makes is the reservation book's own
// (reservation-book-helpers.ts), deleted after the file.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { pick } from './inventory-helpers';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { openTheBookAroundTheFile, shots, TAG, tile, zoneId } from './reservation-book-helpers';
import { confirmedBooking } from './reservation-party-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';
import { startAfter } from './table-clock';

openTheBookAroundTheFile();

const seatedOf = (id: string) => psql(`select status || ' ' || coalesce(table_session_id::text, '') from reservation_reservation where id = '${id}'`);

/** A table two bookings paint Reserved right now, Ana's and Bea's. */
async function reservedByTwo(context: BrowserContext, number: string) {
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number, capacity: 4 });
  const ana = await confirmedBooking(context, `${TAG} Ana ${number}`, startAfter(new Date(), 30), { table_id: table.id, duration_minutes: 15 });
  const bea = await confirmedBooking(context, `${TAG} Bea ${number}`, startAfter(new Date(), 50), { table_id: table.id, party_size: 4 });
  return { table, ana, bea };
}

async function seatedParty(context: BrowserContext, number: string): Promise<{ tableId: string; check: string }> {
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number, capacity: 4 });
  const session = await post<{ id: string }>(context, '/table/sessions/open', { table_id: table.id, guests_count: 3 });
  return { tableId: table.id, check: session.id };
}

/** Bea's booking is Seated with the check at `tableId`, and Ana's still waits. */
function beaIsSeated(tableId: string, ana: string, bea: string): void {
  relayPass();
  const check = psql(`select id from table_tablesession where table_id = '${tableId}' and status = 'open'`);
  expect(seatedOf(bea)).toBe(`seated ${check}`);
  expect(seatedOf(ana)).toBe('confirmed');
}

async function onThePlan(page: Page): Promise<void> {
  await page.goto(`${A}/table/floor-plan`);
  await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
}

test('Transferring a check to a Reserved table asks whose party it is and seats only the booking picked', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    const from = await seatedParty(context, '74');
    const { table, ana, bea } = await reservedByTwo(context, '75');
    await onThePlan(page);
    await expect(tile(page, table.id)).toContainText('Reserved');
    await tile(page, from.tableId).click({ button: 'right' });
    await page.locator('[data-testid=table-sheet-action-transfer]').click();
    await tile(page, table.id).click();
    const party = (id: string) => page.locator(`ion-modal[data-testid=table-party] [data-testid=table-party-${id}]`);
    await expect(party('question')).toHaveText('Whose party is it?');
    await expect(party(ana.id)).toContainText(`${TAG} Ana`);
    await page.mouse.move(0, 0);
    await shots(page, 'TABLE-F15-whose-party', async () => {
      await expect(party(bea.id)).toBeVisible();
    });
    await party(bea.id).click();
    await expect(tile(page, table.id)).toContainText('Occupied');
    await expect(tile(page, from.tableId)).toContainText('Available');
    await expect(shown(page).locator('[data-testid=table-floor-pick]')).toHaveCount(0);
    beaIsSeated(table.id, ana.id, bea.id);
  } finally {
    await context.close();
  }
});

test('Seating a parked check again at a Reserved table asks it too', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/sessions');
  try {
    const { check } = await seatedParty(context, '76');
    await post(context, '/table/sessions/park', { id: check }, 200);
    const { table, ana, bea } = await reservedByTwo(context, '77');
    await page.goto(`${A}/table/sessions`);
    await shown(page).locator('[data-testid=table-sessions-segment-all]').click();
    await rowAction(page, 'table-sessions', check, 'restore');
    const restore = page.locator('ion-modal[data-testid=table-restore]');
    await pick(page, restore.locator('[data-testid=table-restore-table]'), /^\s*77 · /);
    await restore.locator('[data-testid=table-restore-submit]').click();
    await expect(restore.locator('[data-testid=table-restore-party-question]')).toHaveText('Whose party is it?');
    await page.mouse.move(0, 0);
    await shots(page, 'TABLE-F24-whose-party', async () => {
      await expect(restore.locator(`[data-testid=table-restore-party-${bea.id}]`)).toBeVisible();
    });
    await restore.locator(`[data-testid=table-restore-party-${bea.id}]`).click();
    await expect(restore).toBeHidden();
    beaIsSeated(table.id, ana.id, bea.id);
  } finally {
    await context.close();
  }
});
