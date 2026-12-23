// Seating a Reserved table saying whose party it is, from the floor plan or from the till: the bookings it makes and
// what Reservations shows afterwards. What it makes is the reservation book's own (reservation-book-helpers.ts).
import { type BrowserContext, expect, type Page } from '@playwright/test';

import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { bookByApi, showDay, SOON } from './reservation-book-helpers';
import { post, rowAction } from './service-helpers';
import { A } from './stack';
import type { WallTime } from './table-clock';
import { toastSaying } from './toast-helpers';

export const bookingRow = (page: Page, id: string) =>
  shown(page).locator(`[data-testid=reservation-list-row][data-id="${id}"]`);

/** A booking taken and confirmed through the API: it holds its table. */
export async function confirmedBooking(context: BrowserContext, guest: string, when: WallTime, more: Record<string, unknown>) {
  const booked = await bookByApi(context, guest, when, more);
  await post(context, '/reservation/reservations/confirm', { id: booked.id }, 200);
  return booked;
}

export const sessionsAt = (tableId: string, where = 'true') =>
  psql(`select count(*) from table_tablesession where table_id = '${tableId}' and ${where}`);

/** A booking as the API keeps it: its day is the one its time falls on. */
type Booked = { id: string; date: string };

/** In Reservations, the booking picked is Seated with the table's only check and the other one still waits, each on the
 *  day of its own booking: late in the evening the later one falls on tomorrow. `whileSeatedShows` runs with the picked
 *  one on view. */
export async function pickedIsSeated(
  page: Page,
  tableId: string,
  picked: Booked,
  waiting: Booked,
  whileSeatedShows: () => Promise<void> = async () => {},
): Promise<string> {
  relayPass();
  await page.goto(`${A}/reservation/reservations`);
  await showDay(page, picked.date);
  await expect(bookingRow(page, picked.id)).toContainText('Seated');
  await whileSeatedShows();
  await showDay(page, waiting.date);
  await expect(bookingRow(page, waiting.id)).toContainText('Confirmed');
  const check = psql(`select id from table_tablesession where table_id = '${tableId}'`);
  expect(psql(`select table_session_id from reservation_reservation where id = '${picked.id}'`)).toBe(check);
  expect(sessionsAt(tableId)).toBe('1');
  return check;
}

/** After a party with no reservation left, the booking still waits, and «Seat» opens its own check there. */
export async function ownPartyGetsItsOwnCheck(page: Page, tableId: string, booking: string, walkIn: string): Promise<void> {
  relayPass();
  await page.goto(`${A}/reservation/reservations`);
  await showDay(page, SOON.date);
  await expect(bookingRow(page, booking)).toContainText('Confirmed');
  await rowAction(page, 'reservation-list', booking, 'seat');
  await expect(toastSaying(page, 'its check is open in Sales')).toBeVisible();
  await expect(bookingRow(page, booking)).toContainText('Seated');
  expect(sessionsAt(tableId)).toBe('2');
  expect(sessionsAt(tableId, "status = 'open'")).toBe('1');
  expect(psql(`select table_session_id = '${walkIn}' from reservation_reservation where id = '${booking}'`)).toBe('f');
}
