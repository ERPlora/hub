// What the two specs of the Reservations book share (reservation-book.spec.ts and reservation-book.settings.spec.ts).
// What a run creates is named «E2E Rsv <stamp>…» (a zone, its table, guests, slots, a blocked date and a temporary
// change of Schedules open all day); each file's `afterAll` removes all of it, with the holds, the table's checks and
// their orders.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { scrolledTo, shown } from './page-on-view';
import { psql } from './psql';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';
import { bookingDays, startAfter, type WallTime, wallTime } from './table-clock';

const STAMP = Date.now().toString(36).toUpperCase();
export const TAG = `E2E Rsv ${STAMP}`;
export const ZONE = `${TAG} Room`;
export const GUEST = `${TAG} Ana`;
export const WAITING = `${TAG} Luis`;
export const VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
];

/** The business's wall clock (Madrid, hub `a`'s zone) `minutes` from now. */
export function madrid(minutes = 0): WallTime {
  return wallTime(new Date(Date.now() + minutes * 60_000));
}

// A worker keeps this module loaded from one spec file to the next: the clock is read again before each file
// (`openTheBookAroundTheFile`), or «soon» is already past for a file that runs an hour after the first.
export let TODAY = madrid();
/** Half an hour from now on the book's grid, on the day of that time (tomorrow's late in the evening). */
export let SOON = startAfter(new Date(), 30);
export let SOON_TIME = SOON.time;
/** The days the run books on: today and tomorrow, where a time late in the evening falls. */
export let DAYS = bookingDays(new Date());

function readTheClock(now = new Date()): void {
  TODAY = wallTime(now);
  SOON = startAfter(now, 30);
  SOON_TIME = SOON.time;
  DAYS = bookingDays(now);
}
/** The maximum every slot the run makes carries: how `cleanUp` knows them (slots have no name). */
export const SENTINEL = 77;
/** The run's table and zone, made once per spec file and worker by `beforeAll`. */
export let tableId = '';
export let zoneId = '';

function cleanUp(): void {
  const reservations = `select id from reservation_reservation where guest_name like 'E2E Rsv %'`;
  const zones = "select id from table_zone where name like 'E2E Rsv %'";
  const tables = `select id from table_table where zone_id in (${zones})`;
  const sessions = `select id from table_tablesession where table_id in (${tables})`;
  const orders = `select order_id from table_tablesession where table_id in (${tables}) and order_id is not null`;
  const cards = "select id from customer_customer where name like 'E2E Rsv %'";
  psql(
    [
      `delete from table_hold where source_ref in (select id::text from reservation_reservation where guest_name like 'E2E Rsv %') or table_id in (${tables})`,
      `update reservation_waitlistentry set reservation_id = null where guest_name like 'E2E Rsv %'`,
      `delete from reservation_waitlistentry where guest_name like 'E2E Rsv %'`,
      `delete from reservation_reservation where id in (${reservations})`,
      "delete from reservation_blockeddate where reason like 'E2E Rsv %'",
      `create temp table e2e_rsv_orders as ${orders}`,
      'delete from customer_orderlink where order_id in (select order_id from e2e_rsv_orders)',
      `delete from table_sessionmove where session_id in (${sessions})`,
      `delete from table_tablesession where id in (${sessions})`,
      'delete from sale_orderline where order_id in (select order_id from e2e_rsv_orders)',
      'delete from sale_order where id in (select order_id from e2e_rsv_orders)',
      `delete from table_table where id in (${tables})`,
      `delete from table_zone where id in (${zones})`,
      ...['customer_activity', 'customer_consent', 'customer_customer_groups', 'customer_customer_tags', 'customer_customfieldvalue', 'customer_orderlink', 'customer_purchase'].map(
        (table) => `delete from ${table} where customer_id in (${cards})`,
      ),
      `delete from customer_customer where id in (${cards})`,
      `delete from reservation_timeslot where max_reservations = ${SENTINEL}`,
      "delete from schedule_overrideinterval where override_id in (select id from schedule_override where reason like 'E2E Rsv %')",
      "delete from schedule_override where reason like 'E2E Rsv %'",
    ].join('; '),
  );
}

/** Captures of the page in the three viewports (`capture`), each once `ready` says it painted: `APP-RESERVATION-<flow>-<width>`. */
export async function shots(page: Page, flow: string, ready: () => Promise<void>): Promise<void> {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready();
    await capture(page, `APP-RESERVATION-${flow}-${viewport.label}`, { fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 860 });
}

/** A reservation taken through the API (the form is the first test's), on the day and at the time of `when`, with the
 *  run's tag. */
export async function bookByApi(context: BrowserContext, guest: string, when: WallTime, more: Record<string, unknown> = {}) {
  return post<{ id: string; status: string; date: string }>(context, '/reservation/reservations', {
    guest_name: guest,
    guest_phone: `6${String(Date.now()).slice(-8)}`,
    date: when.date,
    time: when.time,
    party_size: 2,
    ...more,
  });
}

/** The book open all day on the run's days (`DAYS`) — a slot each (the dev database has no other: only these runs
 *  make slots) and a temporary change of Schedules open 24 hours, so the run never depends on the dev
 *  database's hours — and a zone with its table 51. */
async function openTheBook(context: BrowserContext): Promise<void> {
  for (const day of DAYS) {
    await post(context, '/reservation/time_slots', { day_of_week: day.weekday, start_time: '00:00', end_time: '23:59', max_reservations: SENTINEL });
  }
  await post(context, '/schedule/overrides', {
    start_date: DAYS[0].date,
    end_date: DAYS[1].date,
    reason: `${TAG} open`,
    is_closed: false,
    intervals: [{ open_time: '00:00', close_time: '00:00' }],
  });
  const zone = await post<{ id: string }>(context, '/table/zones', { name: ZONE });
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number: '51', capacity: 4 });
  zoneId = zone.id;
  tableId = table.id;
}

/** Expects `check` of the reservation `id` at the size just set: of its row and, where a column does not fit, of what
 *  waits under it (`expectInOpenedRow`). */
export async function expectInReservation(page: Page, id: string, check: (opened: Locator) => Promise<void>): Promise<void> {
  await expectInOpenedRow(page, shown(page).locator(`[data-testid=reservation-list-row][data-id="${id}"]`), check);
}

/** A cancelled reservation says why next to «Cancelled», at every size: in its row, or under it where its Status does
 *  not fit (`<flow>-<width>`), and on top of its panel, opened from the book (`<flow>-form-<width>`). */
export async function saysWhy(page: Page, id: string, flow: string, why: string): Promise<void> {
  await shots(page, flow, async () => {
    await expectInReservation(page, id, async (opened) => {
      const reason = opened.locator('[data-testid=reservation-list-reason]');
      await expect(reason).toHaveText(why, ONE_LOOK);
      await scrolledTo(reason);
    });
  });
  const form = page.locator('[data-testid=reservation-form]');
  await rowAction(page, 'reservation-list', id, 'edit');
  await shots(page, `${flow}-form`, async () => {
    await expect(form.locator('[data-testid=reservation-form-notes-only]')).toContainText(why);
  });
  await form.locator('[data-testid=reservation-form-cancel]').click();
  await expect(form).toBeHidden();
}

export const book = (page: Page) => shown(page).locator('[data-testid=reservation-list-row]', { hasText: GUEST });
export const tile = (page: Page, id: string) => shown(page).locator(`[data-testid=table-floor-tile-${id}]`);

/** The floor plan open on the run's zone: the tile of the table `id`. */
export async function planTile(page: Page, id: string): Promise<Locator> {
  await page.goto(`${A}/table/floor-plan`);
  await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
  return tile(page, id);
}

/** The book turned to `date`, the day before or after the one it opened on (the business's today when the test runs). */
export async function showDay(page: Page, date: string): Promise<void> {
  const day = shown(page).locator('[data-testid=reservation-day]');
  const opened = (await day.getAttribute('data-day')) ?? '';
  if (opened !== date) await shown(page).locator(`[data-testid=reservation-day-${opened < date ? 'next' : 'prev'}]`).click();
  await expect(day).toHaveAttribute('data-day', date);
}

/** Once per spec file and worker (a failed test restarts it): what a previous run left goes, and the book opens again;
 *  after the file, what it made goes. */
export function openTheBookAroundTheFile(): void {
  test.beforeAll(async ({ browser }) => {
    readTheClock();
    cleanUp();
    const { context } = await ownerPage(browser, '/reservation/reservations');
    try {
      await openTheBook(context);
    } finally {
      await context.close();
    }
  });
  test.afterAll(cleanUp);
}
