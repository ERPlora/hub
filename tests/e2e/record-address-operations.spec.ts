// A record of the day-to-day lists opens in a window over its list with an address of its own (`open=<id>&modal=record`,
// kept by the list's DataTable): a reservation, a kitchen station and a kitchen ticket's detail, a day of the week, a
// special day and a temporary change (the second tab of its screen, with its prefix, `overrides.open`) and a payment
// method. At 390, 834 and 1440 each one comes back after a reload, opens from its link in a new tab, closes with Back
// and copies its link with «Copy link», which says so in a toast.
// flow: RESERVATION-F08
// flow: KITCHEN-F02, KITCHEN-F21
// flow: SCHEDULE-F02, SCHEDULE-F13
// flow: PAYMENT-F08
import { expect, test } from '@playwright/test';

import { cleanTickets } from './kitchen-helpers';
import { login } from './login';
import { psql } from './psql';
import { allowsTheClipboard, holds, modal, opensInItsWindow, rowOf } from './record-address-helpers';
import { bookingOn, madridDay } from './reservation-helpers';
import { post } from './service-helpers';
import { A } from './stack';

const TAG = 'E2E Rec4';
/** The slot that opens the book for this spec's reservations, known again by its maximum to clean it. */
const SENTINEL = 3634;
const stamp = (): string => Date.now().toString(36);
/** A date far ahead that no other spec books: a special day or a temporary change of this spec takes it alone. */
const farDay = (): string => new Date(Date.UTC(2033, 0, 1) + (Math.floor(Date.now() / 1000) % 360) * 86_400_000).toISOString().slice(0, 10);

allowsTheClipboard();

test.afterAll(() => {
  cleanTickets(TAG);
  psql(
    [
      `delete from reservation_reservation where guest_name like '${TAG}%'`,
      `delete from reservation_timeslot where max_reservations = ${SENTINEL}`,
      `delete from schedule_overrideinterval where override_id in (select id from schedule_override where reason like '${TAG}%')`,
      `delete from schedule_override where reason like '${TAG}%'`,
      `delete from kitchen_station where name like '${TAG}%'`,
      `delete from schedule_specialdayinterval where special_day_id in (select id from schedule_specialday where name like '${TAG}%')`,
      `delete from schedule_specialday where name like '${TAG}%'`,
      `delete from payment_paymentmethod where name like '${TAG}%'`,
    ].join('; '),
  );
});

test('RESERVATION-F08: a reservation opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/reservation/reservations');
  const guest = `${TAG} ${stamp()}`;
  const id = await bookingOn({ day: madridDay(1), sentinel: SENTINEL, reason: `${TAG} open` })(context, guest);
  const window = modal('reservation-form');
  await opensInItsWindow(page, context, {
    list: `${A}/reservation/reservations?search=${encodeURIComponent(guest)}`,
    id,
    row: rowOf('reservation-list', id),
    window,
    shows: (tab) => holds(window(tab), 'reservation-form-guest_name', guest),
    copy: 'reservation-form-copy-link',
    close: 'reservation-form-close',
    shot: 'reservation',
  });
});

test('KITCHEN-F02: a station opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/kitchen/stations');
  const name = `${TAG} ${stamp()}`;
  const station = await post<{ id: string }>(context, '/kitchen/stations', { name });
  const window = modal('kitchen-station-form');
  await opensInItsWindow(page, context, {
    list: `${A}/kitchen/stations?search=${encodeURIComponent(name)}`,
    id: station.id,
    row: rowOf('kitchen-stations', station.id),
    window,
    shows: (tab) => holds(window(tab), 'kitchen-station-form-name', name),
    copy: 'kitchen-station-form-copy-link',
    close: 'kitchen-station-form-close',
    shot: 'station',
  });
});

test('KITCHEN-F21: a ticket\'s detail opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/kitchen/tickets');
  const label = `${TAG} ${stamp()}`;
  const ticket = await post<{ id: string }>(context, '/kitchen/tickets', { label, items: [{ name: 'Salmon' }] });
  const window = modal('kitchen-ticket-detail');
  await opensInItsWindow(page, context, {
    list: `${A}/kitchen/tickets?search=${encodeURIComponent(label)}`,
    id: ticket.id,
    row: rowOf('kitchen-tickets', ticket.id),
    window,
    shows: (tab) => expect(window(tab).locator('[data-testid=kitchen-ticket-detail-label]')).toHaveText(label),
    copy: 'kitchen-ticket-detail-copy-link',
    close: 'kitchen-ticket-detail-close',
    shot: 'ticket',
  });
});

test('SCHEDULE-F02: a day of the week opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/schedule/hours');
  const window = modal('schedule-day-form');
  await opensInItsWindow(page, context, {
    list: `${A}/schedule/hours`,
    id: '5',
    row: rowOf('schedule-hours', '5'),
    window,
    shows: (tab) => expect(window(tab).locator('ion-title')).toContainText(/Saturday|sábado/i),
    copy: 'schedule-day-form-copy-link',
    close: 'schedule-day-form-close',
    shot: 'day',
  });
});

test('SCHEDULE-F13: a special day opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/schedule/special-days');
  const name = `${TAG} ${stamp()}`;
  const day = await post<{ id: string }>(context, '/schedule/special_days', { date: farDay(), name, is_closed: true });
  const window = modal('schedule-special-day-form');
  await opensInItsWindow(page, context, {
    list: `${A}/schedule/special-days?search=${encodeURIComponent(name)}`,
    id: day.id,
    row: rowOf('schedule-special-days', day.id),
    window,
    shows: (tab) => holds(window(tab), 'schedule-special-day-form-name', name),
    copy: 'schedule-special-day-form-copy-link',
    close: 'schedule-special-day-form-close',
    shot: 'special-day',
  });
});

test('SCHEDULE-F13: a temporary change opens in a window at its own address in its tab, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/schedule/special-days');
  const reason = `${TAG} ${stamp()}`;
  const change = await post<{ id: string }>(context, '/schedule/overrides', { start_date: farDay(), end_date: farDay(), reason, is_closed: true });
  const window = modal('schedule-override-form');
  await opensInItsWindow(page, context, {
    prefix: 'overrides.',
    list: `${A}/schedule/special-days?view=overrides&overrides.search=${encodeURIComponent(reason)}`,
    id: change.id,
    row: rowOf('schedule-overrides', change.id),
    window,
    shows: (tab) => holds(window(tab), 'schedule-override-form-reason', reason),
    copy: 'schedule-override-form-copy-link',
    close: 'schedule-override-form-close',
    shot: 'temporary-change',
  });
});

test('PAYMENT-F08: a payment method opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/payment/methods');
  const name = `${TAG} ${stamp()}`;
  const method = await post<{ id: string }>(context, '/payment/methods', { name });
  const window = modal('payment-method-form');
  await opensInItsWindow(page, context, {
    list: `${A}/payment/methods?search=${encodeURIComponent(name)}`,
    id: method.id,
    row: rowOf('payment-methods', method.id),
    window,
    shows: (tab) => holds(window(tab), 'payment-method-form-name', name),
    copy: 'payment-method-form-copy-link',
    close: 'payment-method-form-close',
    shot: 'payment-method',
  });
});
