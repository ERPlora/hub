// The flows of Tables in Sessions and with Reservations, in Chrome and in three sizes (apps/table/WORKBOOK.md, TABLE-F13
// and F21 to F28), against the real apps it works with: Sales (each table's check), Reservations (a confirmed
// reservation holds its table; moving, cancelling or not showing up moves or frees it; seating spends it) and Schedules
// (the book open all day). Each test sets up what it needs through the apps' own APIs (setup, never the check), looks
// at the screen and takes its screenshots `APP-TABLE-<flow>-{390,834,1440}`. The room, its checks and a customer's
// erasure are table-flows.spec.ts; what both share, and make and delete around each file, table-helpers.ts.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { pick } from './inventory-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { reservationTimes } from './table-booking';
import { RESERVED_LEAD_MINUTES } from './table-clock';
import { flowShots, floor, guests, RUN, seat, setZoneId, sheet, tableFlowsAroundTheFile, tableNo, TAG, tile, ZONE } from './table-helpers';

// One room served by each test in turn: a failure stops the rest (a new worker would clean the room up before them).
test.describe.configure({ mode: 'serial' });

tableFlowsAroundTheFile();

// The room table-flows.spec.ts builds from its screens, made here through the API: the run's zone, table 1 (round,
// for six) and table 2, both free.
test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/table/floor-plan');
  try {
    const zone = await post<{ id: string }>(context, '/table/zones', { name: ZONE });
    await post(context, '/table/tables', { zone_id: zone.id, number: '1', capacity: 6, shape: 'round' });
    await post(context, '/table/tables', { zone_id: zone.id, number: '2' });
    setZoneId(zone.id);
  } finally {
    await context.close();
  }
});

/** A wall-clock time («20:00») as the plan paints it (`clock` of `apps/table/frontend/lib/format.ts`): the
 *  browser's own Intl in the page's language («8:00 PM» in English), never a 24-hour string by hand. */
function painted(page: Page, time: string): Promise<string> {
  const [hours, minutes] = time.split(':').map(Number);
  return page.evaluate(
    ([h, m]) =>
      new Intl.DateTimeFormat(document.documentElement.lang, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
        Date.UTC(2000, 0, 1, h, m),
      ),
    [hours, minutes] as const,
  );
}

test('TABLE-F21, F22, F23, F13, F24: the checks of the room in Sessions', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    await floor(page);
    const one = await tableNo(context, '1');

    // TABLE-F21: a party that ordered nothing, closed by hand from Sessions.
    await seat(page, one.id, 2);
    const check = (await tableNo(context, '1')).checks[0];
    await page.goto(`${A}/table/sessions`);
    const sessions = shown(page);
    await rowAction(page, 'table-sessions', check.id, 'close');
    const closing = page.locator('ion-modal[data-testid=table-sessions-close]');
    await expect(closing).toContainText('Table 1');
    await flowShots(page, ['TABLE-F21'], async () => {
      await expect(closing.locator('[data-testid=table-sessions-close-submit]')).toBeEnabled();
    });
    await closing.locator('[data-testid=table-sessions-close-submit]').click();
    await expect(closing).toBeHidden();
    expect((await tableNo(context, '1')).status).toBe('available');

    // TABLE-F22: the closed checks with what they charged; «Details».
    await sessions.locator('[data-testid=table-sessions-segment-closed]').click();
    await rowAction(page, 'table-sessions', check.id, 'detail');
    const detail = page.locator('ion-modal[data-testid=table-session-detail]');
    await expect(detail).toContainText(ZONE);
    await flowShots(page, ['TABLE-F22'], async () => {
      await expect(detail.locator('[data-testid=table-session-detail-done]')).toBeVisible();
    });
    await detail.locator('[data-testid=table-session-detail-done]').click();

    // TABLE-F23: the owner deletes it from the history.
    await rowAction(page, 'table-sessions', check.id, 'delete');
    const removal = page.locator('ion-modal[data-testid=table-sessions-delete]');
    await flowShots(page, ['TABLE-F23'], async () => {
      await expect(removal.locator('[data-testid=table-sessions-delete-submit]')).toBeEnabled();
    });
    await removal.locator('[data-testid=table-sessions-delete-submit]').click();
    await expect(removal).toBeHidden();
    await expect(sessions.locator(`[data-testid=table-sessions-row-${check.id}-detail], [data-testid=table-sessions-row-${check.id}-menu]`)).toHaveCount(0);

    // TABLE-F13: «Remove table» parks the check; the table frees and the check stays open in Sales.
    await floor(page);
    await seat(page, one.id, 2);
    const parked = (await tableNo(context, '1')).checks[0];
    await tile(page, one.id).click({ button: 'right' });
    await flowShots(page, ['TABLE-F13'], async () => {
      await expect(sheet(page).locator('[data-testid=table-sheet-action-park]')).toBeVisible();
    });
    await sheet(page).locator('[data-testid=table-sheet-action-park]').click();
    await expect(tile(page, one.id)).toContainText('Available');
    const order = await api<{ status: string }>(context, A, 'GET', `/sale/orders/detail?order_id=${parked.order_id}`);
    expect(order.data.status).toBe('open');

    // TABLE-F24: «Seat again» from Sessions, at a free table.
    await page.goto(`${A}/table/sessions`);
    await sessions.locator('[data-testid=table-sessions-segment-all]').click();
    await rowAction(page, 'table-sessions', parked.id, 'restore');
    const restore = page.locator('ion-modal[data-testid=table-restore]');
    // Table 1 of the run's zone: another zone of a shared database may have a table 1 too.
    await pick(page, restore.locator('[data-testid=table-restore-table]'), new RegExp(`^\\s*1 · ${ZONE}\\s*$`));
    await flowShots(page, ['TABLE-F24'], async () => {
      await expect(restore.locator('[data-testid=table-restore-submit]')).toBeEnabled();
    });
    await restore.locator('[data-testid=table-restore-submit]').click();
    await expect(restore).toBeHidden();
    expect((await tableNo(context, '1')).status).toBe('occupied');
    await post(context, '/table/sessions/close', { id: parked.id, order_id: parked.order_id }, 200);
  } finally {
    await context.close();
  }
});

test('TABLE-F25, F26, F27, F28: a reservation holds its table, moves it, frees it and is seated', async ({ browser }) => {
  const { soon, evening } = await reservationTimes();
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    await floor(page);
    // `soon` is chosen within the lead the plan paints Reserved from: the running server says the same lead.
    const room = await api<{ reserved_lead_minutes: number }>(context, A, 'GET', '/table/settings');
    expect(room.data.reserved_lead_minutes).toBe(RESERVED_LEAD_MINUTES);
    const one = await tableNo(context, '1');
    const two = await tableNo(context, '2');
    const reserve = async (guest: string, tableId: string, phone: string, at = soon) => {
      const made = await post<{ id: string }>(context, '/reservation/reservations', {
        guest_name: guest,
        guest_phone: phone,
        date: at.date,
        time: at.time,
        party_size: 2,
        table_id: tableId,
      });
      await post(context, '/reservation/reservations/confirm', { id: made.id }, 200);
      return made.id;
    };
    // Under the table while it is free until then; inside it once it is Reserved.
    const table = tile(page, one.id);
    const hour = table.locator('[data-part=hold-time]').or(table.and(page.locator('[data-status=reserved]')).locator('[data-part=line]'));

    // TABLE-F25: a reservation of tonight paints its hour on the plan in the page's language («8:00 PM» in
    // English). Always an afternoon one of today, whatever the time of the run (before noon an hour reads the
    // same in 24 h and in 12 h).
    const tonight = await painted(page, evening.time);
    expect(tonight).toContain('PM');
    const noa = await reserve(`${TAG} Noa`, one.id, `6${RUN.slice(-8).replace(/\D/g, '6').padStart(8, '6')}`, evening);
    await expect(hour).toContainText(tonight);
    await post(context, '/reservation/reservations/cancel', { id: noa }, 200);
    await expect(hour).toHaveCount(0);

    // TABLE-F25: confirmed, the table is Reserved (within the hour) with the name — a long one — and the hour.
    const marta = await reserve(`${TAG} Marta de la Concepción Fernández-Villaverde`, one.id, `6${RUN.slice(-8).replace(/\D/g, '2').padStart(8, '2')}`);
    await expect(tile(page, one.id)).toContainText('Reserved');
    await expect(hour).toContainText(await painted(page, soon.time));
    await flowShots(page, ['TABLE-F25'], async () => {
      await expect(hour).toBeVisible();
    });

    // TABLE-F26: the reservation moves to table 2: the hold goes with it.
    await post(context, '/reservation/reservations/update', { id: marta, table_id: two.id }, 200);
    await expect(tile(page, two.id)).toContainText('Reserved');
    await expect(tile(page, one.id)).toContainText('Available');
    await flowShots(page, ['TABLE-F26'], async () => {
      await expect(tile(page, two.id)).toContainText('Reserved');
    });

    // TABLE-F27: one cancelled and one not shown leave table 1 Available.
    const luis = await reserve(`${TAG} Luis`, one.id, `6${RUN.slice(-8).replace(/\D/g, '3').padStart(8, '3')}`);
    await expect(tile(page, one.id)).toContainText('Reserved');
    await post(context, '/reservation/reservations/cancel', { id: luis }, 200);
    await expect(tile(page, one.id)).toContainText('Available');
    const eva = await reserve(`${TAG} Eva`, one.id, `6${RUN.slice(-8).replace(/\D/g, '4').padStart(8, '4')}`);
    await expect(tile(page, one.id)).toContainText('Reserved');
    await post(context, '/reservation/reservations/no_show', { id: eva }, 200);
    await expect(tile(page, one.id)).toContainText('Available');
    await flowShots(page, ['TABLE-F27'], async () => {
      await expect(tile(page, one.id)).toContainText('Available');
    });

    // TABLE-F28: the party of table 2 arrives: it is Marta's, the prompt starts from her party and seating spends
    // her hold.
    await tile(page, two.id).click();
    await sheet(page).locator(`[data-testid=table-sheet-party-${marta}]`).click();
    await expect(sheet(page).locator('[data-testid=table-sheet-hold]')).toContainText('Marta');
    await expect(guests(page).locator('[data-testid=table-guests-value]')).toContainText('2');
    await flowShots(page, ['TABLE-F28'], async () => {
      await expect(guests(page)).toBeVisible();
    });
    await page.locator('[data-testid=table-guests-confirm]').click();
    await expect(tile(page, two.id)).toContainText('Occupied');
    expect((await tableNo(context, '2')).hold).toBeNull();
    const check = (await tableNo(context, '2')).checks[0];
    await post(context, '/table/sessions/close', { id: check.id, order_id: check.order_id }, 200);
  } finally {
    await context.close();
  }
});
